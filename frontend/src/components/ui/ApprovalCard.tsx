import { Clock, FlaskConical } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode, Ref } from 'react';

import { Button } from './Button';
import { cx } from './cx';
import { DiffRow } from './DiffRow';
import { StatusPill } from './StatusPill';
import type { PillTone } from './StatusPill';

export interface ApprovalDiff {
  label: ReactNode;
  from: string;
  to: string;
  note?: ReactNode;
}

export interface ApprovalCardProps {
  incidentId: string;
  title: string;
  /** Defaults to the amber "Awaiting approval" pill. */
  status?: { tone: PillTone; label: string };
  /** One line on the cause, under the title. */
  summary?: ReactNode;
  evidence?: { label: string; value: ReactNode }[];
  diffs: ApprovalDiff[];
  requestIds?: string[];
  /** Whole seconds until the plan expires. Omit when the plan has no live countdown. */
  secondsLeft?: number | null;
  /** The plan can no longer be approved. */
  expired?: boolean;
  onApprove?: () => void;
  onReject?: () => void;
  approveLabel?: string;
  rejectLabel?: string;
  /** Which action is in flight: both buttons are held until it settles. */
  busy?: 'approve' | 'reject' | null;
  /** Marks the card as the landing page's illustrative incident. */
  example?: boolean;
  /** A line under the buttons, e.g. "Nothing has changed yet." */
  footer?: ReactNode;
  /** Replaces the plain incident id, e.g. with an id that has a copy button. */
  idNode?: ReactNode;
  /** A line under the evidence: how long the plan has waited, how long it has left. */
  meta?: ReactNode;
  /** Replaces the Approve and Reject buttons, where the decision is made elsewhere (a review drawer). */
  actions?: ReactNode;
  /** Shown under the card body, inside it: the run's stages, or a refusal. */
  extra?: ReactNode;
  /** Replaces the list of affected request ids, e.g. with a table that also shows each request's status. */
  requests?: ReactNode;
  headingLevel?: 'h2' | 'h3' | 'h4';
  approveRef?: Ref<HTMLButtonElement>;
  className?: string;
}

/** The strip across the top of a decision card: incident id, status pill and, for the landing page's illustration, the example tag. */
export function ApprovalCardHeader({
  incidentId,
  idNode,
  status,
  example = false,
}: {
  incidentId: string;
  idNode?: ReactNode;
  status: { tone: PillTone; label: string };
  example?: boolean;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line px-4 py-2.5">
      {idNode ?? (
        <code className="font-mono text-xs text-ink-muted" translate="no">
          {incidentId}
        </code>
      )}
      <StatusPill tone={status.tone} data-status-label="">
        {status.label}
      </StatusPill>
      {example && (
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-control border border-line bg-subtle px-1.5 py-0.5 text-xs font-medium text-ink-muted">
          <FlaskConical size={12} aria-hidden="true" />
          Example incident · Simulated
        </span>
      )}
    </header>
  );
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

/**
 * The decision, as one card: which incident, what the evidence says, the exact
 * change as `from → to`, the requests it covers, how long it stays valid, and
 * the two buttons. Presentational: data and callbacks arrive as props, so the
 * landing page's example and the workbench draw it the same way.
 */
export function ApprovalCard({
  incidentId,
  title,
  status = { tone: 'awaiting', label: 'Awaiting approval' },
  summary,
  evidence = [],
  diffs,
  requestIds = [],
  secondsLeft = null,
  expired = false,
  onApprove,
  onReject,
  approveLabel = 'Approve plan',
  rejectLabel = 'Reject',
  busy = null,
  example = false,
  footer,
  idNode,
  meta,
  actions,
  extra,
  requests,
  headingLevel: Heading = 'h3',
  approveRef,
  className,
}: ApprovalCardProps) {
  const headingId = useId();
  const urgent = secondsLeft !== null && secondsLeft < 120;
  return (
    <article
      aria-labelledby={headingId}
      className={cx('rounded-card border border-line bg-surface text-ink shadow-card', className)}
    >
      <ApprovalCardHeader
        incidentId={incidentId}
        idNode={idNode}
        status={status}
        example={example}
      />

      <div className="flex flex-col gap-4 px-4 py-4">
        <div>
          <Heading id={headingId} className="text-base font-semibold text-ink">
            {title}
          </Heading>
          {summary && <p className="mt-1 mb-0 text-sm text-ink-muted">{summary}</p>}
        </div>

        {evidence.length > 0 && (
          <dl className="m-0 divide-y divide-line rounded-control border border-line">
            {evidence.map((row) => (
              <div key={row.label} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 px-3 py-1.5 text-[13px]">
                <dt className="text-ink-muted">{row.label}</dt>
                <dd className="m-0 text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {diffs.length > 0 && (
          <dl className="m-0 space-y-1 rounded-control bg-subtle px-3 py-2.5">
            {diffs.map((diff, index) => (
              <DiffRow key={index} {...diff} />
            ))}
          </dl>
        )}

        {meta && <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-muted">{meta}</div>}

        {requests ?? (requestIds.length > 0 && (
          <div>
            <p className="m-0 mb-1.5 text-xs font-medium text-ink-muted">
              Affected requests ({requestIds.length}). Only these are replayed.
            </p>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {requestIds.map((id) => (
                <li
                  key={id}
                  className="rounded-control border border-line bg-surface px-1.5 py-0.5 font-mono text-xs tabular-nums text-ink"
                >
                  {id}
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
          {actions ? (
            actions
          ) : expired ? (
            <p className="m-0 inline-flex items-center gap-1.5 text-sm font-medium text-red">
              <Clock size={14} aria-hidden="true" />
              Plan expired. It can no longer be approved.
            </p>
          ) : (
            <>
              <Button variant="primary" onClick={onApprove} busy={busy === 'approve'} disabled={busy !== null || !onApprove} ref={approveRef}>
                {approveLabel}
              </Button>
              <Button variant="danger" onClick={onReject} disabled={busy !== null || !onReject}>
                {rejectLabel}
              </Button>
              {secondsLeft !== null && (
                <span
                  className={cx(
                    'ml-auto inline-flex items-center gap-1.5 font-mono text-sm tabular-nums',
                    urgent ? 'font-semibold text-red' : 'text-amber',
                  )}
                >
                  <Clock size={14} aria-hidden="true" />
                  Expires in {formatClock(secondsLeft)}
                </span>
              )}
            </>
          )}
        </div>
        {footer && <div className="text-xs text-ink-muted">{footer}</div>}
        {extra}
      </div>
    </article>
  );
}
