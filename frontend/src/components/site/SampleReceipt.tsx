import { Check, Copy } from 'lucide-react';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { Button } from '../ui/Button';
import { ReceiptTable } from '../ui/ReceiptTable';
import { StatusPill } from '../ui/StatusPill';
import type { PillTone } from '../ui/StatusPill';

/**
 * ILLUSTRATIVE DATA. The receipt the landing page's simulated incident ends
 * on. Its fields follow the Receipt model in packages/domain/models.py and
 * the check names the executor writes (services/executor/rollback_executor.py).
 * The plan digest is not a receipt field: it lives on the approval, so it is
 * shown here in an `approval` block joined in for the example, and the
 * caption says so. IDs, hashes and timings are made up.
 */
/** The incident the landing page's simulation is about; the receipt below belongs to it. */
export const SIM_INCIDENT_ID = 'inc_3X8PZ6WD0B';
/** The approved plan's fingerprint in the sample; the landing preview shows its first characters. */
export const SIM_PLAN_DIGEST = 'sha256:32ab911c3d8eb3f72f319d19ca7168593e4571238ce7cabdb01ed5abf8c9da42';

const RECEIPT = {
  schema_version: '1.0',
  receipt_id: 'rcp_7Q2M9C4K1F',
  incident_id: SIM_INCIDENT_ID,
  mode: 'fixture',
  outcome: 'recovered',
  plan_id: 'pln_4N0B7R2T5H',
  approval: {
    approval_id: 'apr_1T9DK3M8QS',
    approved_by: 'you',
    plan_digest: SIM_PLAN_DIGEST,
  },
  applied_version: '6',
  verification: [
    { check: 'alias_version', passed: true, details: 'alias "live" -> version 6' },
    { check: 'canary_invocation', passed: true, details: 'completed in 184 ms' },
    { check: 'canary_result_and_hash', passed: true, details: 'result matches known-good output' },
  ],
  requests: [
    { request_id: 'invoice-a', outcome: 'completed', result_id: 'res_A41F7' },
    { request_id: 'invoice-b', outcome: 'completed', result_id: 'res_B92C3' },
    { request_id: 'invoice-c', outcome: 'completed', result_id: 'res_C05E8' },
  ],
  unresolved_request_ids: [],
  timing_ms: { rollback: 412, canary: 184, replay: 936 },
  created_at: '2026-12-21T18:55:41Z',
};

/**
 * The same incident with a worse ending, for the landing page's receipt
 * section: the rollback and canary passed, one request had already been
 * written, and one still failed on replay. The outcome values are the
 * Receipt schema's own (ReceiptOutcome.PARTIAL, ReceiptRequestOutcome).
 */
const PARTIAL_RECEIPT = {
  ...RECEIPT,
  receipt_id: 'rcp_8V3N0D5L2G',
  outcome: 'partial',
  requests: [
    { request_id: 'invoice-a', outcome: 'completed', result_id: 'res_A41F7' },
    { request_id: 'invoice-b', outcome: 'already_completed', result_id: 'res_B92C3' },
    { request_id: 'invoice-c', outcome: 'still_failed', result_id: null },
  ],
  unresolved_request_ids: ['invoice-c'],
  timing_ms: { rollback: 398, canary: 184, replay: 1022 },
};

type Variant = 'recovered' | 'partial';

const SOURCES: Record<Variant, string> = {
  recovered: JSON.stringify(RECEIPT, null, 2),
  partial: JSON.stringify(PARTIAL_RECEIPT, null, 2),
};

const REQUEST_OUTCOME: Record<string, { label: string; tone: PillTone }> = {
  completed: { label: 'Completed', tone: 'recovered' },
  already_completed: { label: 'Already completed', tone: 'neutral' },
  still_failed: { label: 'Still failing', tone: 'attention' },
};

/**
 * A small JSON highlighter: keys, strings, numbers, booleans and null each
 * get a class; punctuation and whitespace pass through. Enough for a fixed,
 * trusted sample; not a general-purpose parser.
 */
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function highlight(source: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of source.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) out.push(source.slice(last, index));
    const [whole, string, colon, bool] = match;
    if (string !== undefined && colon !== undefined) {
      out.push(
        <Fragment key={index}>
          <span className="text-brand">{string}</span>
          {colon}
        </Fragment>,
      );
    } else if (string !== undefined) {
      out.push(
        <span key={index} className="text-green">
          {string}
        </span>,
      );
    } else {
      out.push(
        <span key={index} className={bool !== undefined || whole === 'null' ? 'text-amber' : 'text-blue'}>
          {whole}
        </span>,
      );
    }
    last = index + whole.length;
  }
  if (last < source.length) out.push(source.slice(last));
  return out;
}

const HIGHLIGHTED: Record<Variant, ReactNode[]> = {
  recovered: highlight(SOURCES.recovered),
  partial: highlight(SOURCES.partial),
};

const TITLE: Record<Variant, string> = {
  recovered: 'Sample recovery receipt',
  partial: 'Sample receipt: one request still failing',
};

/**
 * `recovered` (the default) is the receipt the simulated incident ends on.
 * `partial` is the same incident where one request did not recover.
 */
export function SampleReceipt({ variant = 'recovered' }: { variant?: Variant } = {}) {
  const titleId = useId();
  const SOURCE = SOURCES[variant];
  const receipt = variant === 'partial' ? PARTIAL_RECEIPT : RECEIPT;
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = () => {
    void navigator.clipboard?.writeText(SOURCE).then(() => {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4"
      aria-labelledby={titleId}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-prose">
          <h3 id={titleId} className="text-sm font-semibold text-ink">
            {TITLE[variant]}
          </h3>
          <p className="mt-1 mb-0 text-xs text-ink-muted">
            Simulated. Fields follow the receipt schema. The approval block, with the plan fingerprint, is joined in
            for this example; IDs and timings are made up.
          </p>
        </div>
        <Button size="sm" onClick={copy} icon={copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}>
          {copied ? 'Copied' : 'Copy JSON'}
        </Button>
      </header>

      <ReceiptTable
        label="Per-request outcomes"
        rows={receipt.requests}
        rowKey={(row) => row.request_id}
        minWidth={420}
        columns={[
          { key: 'id', header: 'Request ID', width: '40%', mono: true, cell: (row) => row.request_id },
          {
            key: 'outcome',
            header: 'Outcome',
            width: '30%',
            cell: (row) => {
              const outcome = REQUEST_OUTCOME[row.outcome] ?? { label: row.outcome, tone: 'neutral' as const };
              return <StatusPill tone={outcome.tone}>{outcome.label}</StatusPill>;
            },
          },
          { key: 'result', header: 'Result ID', mono: true, cell: (row) => row.result_id ?? 'None' },
        ]}
      />

      <ReceiptTable
        label="Verification checks"
        rows={receipt.verification}
        rowKey={(row) => row.check}
        minWidth={520}
        columns={[
          { key: 'check', header: 'Check', width: '34%', mono: true, cell: (row) => row.check },
          {
            key: 'passed',
            header: 'Result',
            width: '18%',
            cell: (row) => <StatusPill tone={row.passed ? 'recovered' : 'attention'}>{row.passed ? 'Passed' : 'Failed'}</StatusPill>,
          },
          { key: 'details', header: 'Detail', mono: true, wrap: true, cell: (row) => row.details },
        ]}
      />

      <div>
        <p className="m-0 mb-1.5 text-xs font-medium text-ink-muted">The same receipt as JSON</p>
        {/* Scrollable, so it must be reachable from the keyboard. */}
        <pre
          className="m-0 max-h-72 overflow-auto rounded-control border border-line bg-subtle p-3 font-mono text-xs leading-5 text-ink"
          tabIndex={0}
          aria-label="Sample receipt as JSON"
        >
          <code>{HIGHLIGHTED[variant]}</code>
        </pre>
      </div>
      {/* aria-live rather than role="status": the card already has one status region. */}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Receipt copied to the clipboard.' : ''}
      </span>
    </section>
  );
}
