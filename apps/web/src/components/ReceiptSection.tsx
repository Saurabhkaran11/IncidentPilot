import { useEffect, useState } from 'react';

import { ApiError, api } from '../api';
import { REQUEST_OUTCOME_META, formatDateTime, formatDuration } from '../format';
import type { Incident, Receipt } from '../types';
import { Badge } from './Badge';
import { Button } from './ui/Button';
import { ReceiptTable } from './ui/ReceiptTable';
import { RefusalRow } from './ui/RefusalRow';

const RECEIPT_OUTCOME_META = {
  recovered: { tone: 'good' as const, label: 'Recovered' },
  partial: { tone: 'warn' as const, label: 'Partial recovery' },
  needs_attention: { tone: 'bad' as const, label: 'Needs attention' },
};

const CHECK_LABELS: Record<string, string> = {
  alias_version: 'Alias points at the approved version',
  canary_invocation: 'Canary invocation executed on that version',
  canary_result_and_hash: 'Canary wrote a durable result with a matching hash',
};

const RETRY_FIRST_MS = 2000;
const RETRY_MAX_MS = 10_000;

function download(filename: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/markdown;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Section 4 -- the product's central artifact. Two rules it enforces: a failed
 * check never renders green, and unresolved requests stay visible.
 */
/**
 * True when a receipt should exist by now. The incident's `latest_receipt_id`
 * is not always populated, so the terminal state is what tells us.
 */
export function receiptExpected(incident: Incident): boolean {
  return (
    incident.latest_receipt_id !== null ||
    incident.state === 'recovered' ||
    incident.state === 'service_restored_pending_requests' ||
    incident.state === 'needs_attention'
  );
}

export function ReceiptSection({
  incident,
  headingLevel = 'h3',
}: {
  incident: Incident;
  /** The level of "Recovery receipt": h3 inside an incident page, h2 on the receipt page (under its h1). */
  headingLevel?: 'h2' | 'h3';
}) {
  const Heading = headingLevel;
  const SubHeading = headingLevel === 'h2' ? 'h3' : 'h4';
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [exporting, setExporting] = useState(false);

  const expectReceipt = receiptExpected(incident);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    if (!expectReceipt) {
      setReceipt(null);
      setError(null);
      return;
    }
    // While the receipt is not written yet, ask again: 2s, 4s, 8s, then every
    // 10s. Any other outcome (the receipt, or a real error) stops the loop.
    let delay = RETRY_FIRST_MS;
    const fetchReceipt = async () => {
      try {
        const next = await api.getReceipt(incident.incident_id);
        if (cancelled) return;
        setReceipt(next);
        setError(null);
      } catch (caught) {
        if (cancelled) return;
        const failure = caught as ApiError;
        setError(failure);
        if (failure.code === 'RECEIPT_NOT_READY') {
          timer = window.setTimeout(() => void fetchReceipt(), delay);
          delay = Math.min(delay * 2, RETRY_MAX_MS);
        }
      }
    };
    void fetchReceipt();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [incident.incident_id, incident.state, incident.latest_receipt_id, expectReceipt]);

  const exportMarkdown = async () => {
    setExporting(true);
    try {
      const markdown = await api.getReceiptMarkdown(incident.incident_id);
      download(`receipt-${incident.incident_id}.md`, markdown);
    } catch (caught) {
      setError(caught as ApiError);
    } finally {
      setExporting(false);
    }
  };

  const outcome = receipt ? RECEIPT_OUTCOME_META[receipt.outcome] : null;
  const failedChecks = receipt?.verification.filter((check) => !check.passed) ?? [];

  return (
    <section className="rounded-card border border-line bg-surface" aria-labelledby="receipt-heading">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <Heading id="receipt-heading" className="text-sm font-semibold text-ink">
          Recovery receipt
        </Heading>
        {receipt && (
          <Button size="sm" onClick={() => void exportMarkdown()} disabled={exporting}>
            {exporting ? 'Exporting…' : 'Export receipt (Markdown)'}
          </Button>
        )}
      </header>
      <div className="flex flex-col gap-5 px-4 py-4">
        {!expectReceipt && (
          <p className="m-0 text-sm text-ink-muted">
            The receipt is written once an approved action has been applied and verified. It will account
            for every affected request, recovered or not.
          </p>
        )}

        {expectReceipt && !receipt && error?.code === 'RECEIPT_NOT_READY' && (
          <p className="m-0 text-sm text-ink-muted" role="status">
            The execution finished but the receipt is not written yet. It appears here shortly.
          </p>
        )}

        {expectReceipt && !receipt && error && error.code !== 'RECEIPT_NOT_READY' && (
          <div className="rounded-control border border-red-line bg-red-soft px-3 py-2.5 text-sm text-red" role="alert">
            <p className="m-0 font-semibold">Could not load the receipt</p>
            <p className="m-0">{error.message}</p>
          </div>
        )}

        {expectReceipt && !receipt && !error && (
          <div aria-busy="true">
            <div className="skeleton" style={{ width: '50%' }} />
            <div className="skeleton" />
          </div>
        )}

        {receipt && outcome && (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm" role="status">
              <Badge tone={outcome.tone}>{outcome.label}</Badge>
              <span>
                Rolled{' '}
                <code className="font-mono text-[13px] tabular-nums">
                  {receipt.applied_version ? `to version ${receipt.applied_version}` : 'no version'}
                </code>{' '}
                under approval <code className="font-mono text-[13px]">{receipt.approval_id}</code>.
              </span>
            </div>

            <dl className="m-0 grid gap-x-8 gap-y-2 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Receipt', receipt.receipt_id],
                ['Incident', receipt.incident_id],
                ['Written', formatDateTime(receipt.created_at)],
                ['Mode', receipt.mode],
              ].map(([term, value]) => (
                <div key={term} className="min-w-0">
                  <dt className="text-xs text-ink-muted">{term}</dt>
                  <dd className="m-0 truncate font-mono tabular-nums text-ink" title={value}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            {failedChecks.length > 0 && (
              <div role="alert" className="rounded-card border border-red-line bg-red-soft">
                <ul className="m-0 list-none p-0">
                  <RefusalRow
                    headingLevel={SubHeading}
                    item={{
                      rule: 'Verification failed',
                      happened: `${failedChecks.length} verification check${failedChecks.length === 1 ? '' : 's'} failed after the rollback.`,
                      why: 'This incident is not recovered, and it is never reported as recovered. Do not treat the service as healthy.',
                      tone: 'attention',
                    }}
                  />
                </ul>
              </div>
            )}

            <div>
              <SubHeading className="mb-2 text-sm font-semibold text-ink">Verification checks</SubHeading>
              <ReceiptTable
                label="Verification checks"
                rows={receipt.verification}
                rowKey={(check) => check.check}
                minWidth={720}
                columns={[
                  {
                    key: 'check',
                    header: 'Check',
                    width: '36%',
                    wrap: true,
                    cell: (check) => CHECK_LABELS[check.check] ?? check.check,
                  },
                  {
                    key: 'result',
                    header: 'Result',
                    width: '110px',
                    cell: (check) => <Badge tone={check.passed ? 'good' : 'bad'}>{check.passed ? 'Passed' : 'Failed'}</Badge>,
                  },
                  { key: 'details', header: 'Detail', mono: true, wrap: true, cell: (check) => check.details ?? check.check },
                  { key: 'at', header: 'Observed at', width: '215px', mono: true, cell: (check) => formatDateTime(check.observed_at) },
                ]}
              />
            </div>

            <div>
              <SubHeading className="mb-2 text-sm font-semibold text-ink">Per-request outcomes ({receipt.requests.length})</SubHeading>
              <ReceiptTable
                label="Per-request outcomes"
                rows={receipt.requests}
                rowKey={(request) => request.request_id}
                minWidth={1000}
                columns={[
                  { key: 'id', header: 'Request ID', width: '300px', mono: true, cell: (request) => request.request_id },
                  {
                    key: 'outcome',
                    header: 'Outcome',
                    width: '190px',
                    cell: (request) => {
                      const meta = REQUEST_OUTCOME_META[request.outcome];
                      return <Badge tone={meta.tone}>{meta.label}</Badge>;
                    },
                  },
                  { key: 'result', header: 'Result ID', width: '300px', mono: true, cell: (request) => request.result_id ?? '—' },
                  { key: 'detail', header: 'Detail', mono: true, wrap: true, cell: (request) => request.details ?? '—' },
                ]}
              />
              {receipt.unresolved_request_ids.length > 0 ? (
                <div className="mt-3 rounded-control border border-red-line bg-red-soft px-3 py-2.5 text-sm text-red" role="alert">
                  <strong>
                    {receipt.unresolved_request_ids.length} request
                    {receipt.unresolved_request_ids.length === 1 ? '' : 's'} still unresolved
                  </strong>
                  <ul className="m-0 mt-1.5 flex list-none flex-wrap gap-1.5 p-0">
                    {receipt.unresolved_request_ids.map((id) => (
                      <li key={id} className="rounded-control border border-red-line bg-surface px-1.5 py-0.5 font-mono text-xs">
                        {id}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="mt-2 mb-0 text-[13px] text-ink-muted">
                  No unresolved requests. Every request in the approved batch has a recorded outcome.
                </p>
              )}
            </div>

            <div>
              <SubHeading className="mb-2 text-sm font-semibold text-ink">Elapsed</SubHeading>
              <dl className="m-0 grid gap-x-8 gap-y-2 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(receipt.timing_ms).map(([phase, ms]) => (
                  <div key={phase}>
                    <dt className="text-xs text-ink-muted">{phase}</dt>
                    <dd className="m-0 font-mono tabular-nums text-ink">{formatDuration(ms)}</dd>
                  </div>
                ))}
                <div>
                  <dt className="text-xs text-ink-muted">model</dt>
                  <dd className="m-0 font-mono text-ink">{receipt.usage.model_id}</dd>
                </div>
              </dl>
            </div>

            <details className="raw">
              <summary>Receipt JSON</summary>
              <pre>{JSON.stringify(receipt, null, 2)}</pre>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
