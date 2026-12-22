import { CheckCircle2, Clock, ExternalLink, FileSearch, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { ApiError, api, newIdempotencyKey } from '../../api';
import { STATE_META, formatCountdown, formatDateTime, shortHash } from '../../format';
import { useIncidentStream, useNow } from '../../hooks';
import { paths } from '../../router';
import type { Incident, IncidentListItem, IncidentState, PlanResponse } from '../../types';
import { StateBadge } from '../Badge';
import { DecisionSection } from '../DecisionSection';
import { SlideOver } from '../SlideOver';
import { refusalFor } from '../refusals';
import { ApprovalCard as ApprovalCardView } from '../ui/ApprovalCard';
import { Button } from '../ui/Button';
import { CopyId } from '../ui/CopyId';
import { cx } from '../ui/cx';
import { RefusalRow } from '../ui/RefusalRow';
import type { Stage, StepStatus } from './stages';
import { STATUS_WORD, stepsFor } from './stages';

/** The incident and its active plan, fetched again whenever the incident changes. */
export function usePlan(incidentId: string, refreshKey: string) {
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [none, setNone] = useState(false);

  useEffect(() => {
    if (!incidentId) return undefined;
    let cancelled = false;
    void (async () => {
      try {
        const next = await api.getIncident(incidentId);
        if (cancelled) return;
        setIncident(next);
        if (!next.active_plan_id) {
          setNone(true);
          setPlan(null);
          return;
        }
        const response = await api.getPlan(incidentId, next.active_plan_id);
        if (!cancelled) {
          setPlan(response);
          setNone(false);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) setError(caught as ApiError);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [incidentId, refreshKey]);

  return { plan, incident, error, none, service: incident?.impact.service ?? null };
}

function waited(fromIso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 60_000));
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

const STEP_STYLE: Record<StepStatus, string> = {
  done: 'bg-green-mark',
  active: 'bg-blue-mark',
  queued: 'bg-blue-mark/50',
  waiting: 'bg-amber-mark',
  halted: 'bg-red-mark',
  partial: 'bg-amber-mark',
  upcoming: 'bg-line-strong',
};

/** The six stages as a compact row: a dot per stage and its name; the status is spelled out for screen readers. */
export function MiniTimeline({ stages, state }: { stages: Stage[]; state: IncidentState }) {
  const steps = stepsFor(state);
  return (
    <ol className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs text-ink-muted" aria-label="Pipeline stages">
      {stages.map((stage, i) => (
        <li key={stage.key} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={cx('size-2 rounded-full', STEP_STYLE[steps[i]])} />
          <span className={steps[i] === 'upcoming' ? 'text-ink-faint' : 'font-medium text-ink'}>{stage.short}</span>
          <span className="sr-only">: {STATUS_WORD[steps[i]]}</span>
        </li>
      ))}
    </ol>
  );
}

/** How long a plan has left, in amber mono; red under two minutes; a plain sentence once it has expired. */
export function Expiry({ plan, now, className }: { plan: PlanResponse | null; now: number; className?: string }) {
  if (!plan) return <span className={cx('text-ink-faint', className)}>Plan loading…</span>;
  const left = new Date(plan.presentation.expires_at).getTime() - now;
  if (left <= 0) {
    return (
      <span className={cx('inline-flex items-center gap-1.5 font-medium text-red', className)} title={formatDateTime(plan.presentation.expires_at)}>
        <Clock size={13} aria-hidden="true" />
        Plan expired. Re-investigate to continue.
      </span>
    );
  }
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 font-mono tabular-nums', left < 120_000 ? 'font-semibold text-red' : 'text-amber', className)}
      title={formatDateTime(plan.presentation.expires_at)}
    >
      <Clock size={13} aria-hidden="true" />
      Expires in {formatCountdown(plan.presentation.expires_at, now)}
    </span>
  );
}

function PendingApproval({
  item,
  stages,
  now,
  onReview,
  onChanged,
}: {
  item: IncidentListItem;
  stages: Stage[];
  now: number;
  onReview: (id: string) => void;
  onChanged: () => void;
}) {
  const { plan, incident, error, service } = usePlan(item.incident_id, item.updated_at);
  const [busy, setBusy] = useState<'reject' | 'investigate' | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);
  const [refusal, setRefusal] = useState<ApiError | null>(null);
  // One key per action and incident version, so a double click is one request.
  const keys = useRef<Record<string, string>>({});
  const keyFor = (action: string) => {
    const scope = `${action}:${incident?.active_plan_id ?? item.incident_id}:${incident?.version ?? 0}`;
    keys.current[scope] ??= newIdempotencyKey();
    return keys.current[scope];
  };

  const expired = plan !== null && Date.parse(plan.presentation.expires_at) <= now;

  const reject = async () => {
    if (!plan || !incident?.active_plan_id) return;
    setBusy('reject');
    setRefusal(null);
    try {
      await api.decide(
        item.incident_id,
        {
          plan_id: incident.active_plan_id,
          plan_digest: plan.plan_digest,
          expected_incident_version: incident.version,
          decision: 'reject',
        },
        keyFor('reject'),
      );
      setConfirmReject(false);
      onChanged();
    } catch (caught) {
      setRefusal(caught as ApiError);
    } finally {
      setBusy(null);
    }
  };

  const reinvestigate = async () => {
    if (!incident) return;
    setBusy('investigate');
    setRefusal(null);
    try {
      await api.startInvestigation(item.incident_id, incident.version, keyFor('investigate'));
      onChanged();
    } catch (caught) {
      setRefusal(caught as ApiError);
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="m-0 list-none">
      <ApprovalCardView
        incidentId={item.incident_id}
        idNode={<CopyId value={item.incident_id} className="approval-id" />}
        status={{ tone: expired ? 'neutral' : 'awaiting', label: expired ? 'Plan expired' : STATE_META[item.state].label }}
        title={`${item.failed_requests} failed ${item.failed_requests === 1 ? 'request' : 'requests'} in ${item.app_id}`}
        headingLevel="h3"
        evidence={[
          { label: 'Affected service', value: service ?? '…' },
          { label: 'Change', value: plan ? `One alias move, replay ${plan.plan.replay_requests.length} requests` : '…' },
          { label: 'Approver', value: 'Operator role (shared)' },
        ]}
        diffs={plan ? [{ label: `alias ${plan.plan.alias_name}`, from: `v${plan.plan.from_version}`, to: `v${plan.plan.to_version}` }] : []}
        meta={
          <>
            {/* Counted from when the plan was created, not the incident's last update. */}
            <span className="font-mono tabular-nums" title={plan ? `Plan ready ${formatDateTime(plan.plan.created_at)}` : undefined}>
              {plan ? `Waiting ${waited(plan.plan.created_at, now)}` : 'Waiting…'}
            </span>
            {error ? <span className="text-ink-faint">Plan unavailable: {error.message}</span> : <Expiry plan={plan} now={now} />}
          </>
        }
        actions={
          <>
            {expired ? (
              <Button variant="primary" size="sm" icon={<RefreshCw size={14} aria-hidden="true" />} onClick={() => void reinvestigate()} disabled={busy !== null || !incident}>
                {busy === 'investigate' ? 'Queueing…' : 'Re-investigate'}
              </Button>
            ) : confirmReject ? (
              <>
                <Button variant="danger" size="sm" onClick={() => void reject()} disabled={busy !== null || !plan}>
                  {busy === 'reject' ? 'Rejecting…' : 'Confirm reject'}
                </Button>
                <Button size="sm" onClick={() => setConfirmReject(false)} disabled={busy !== null}>
                  Keep plan
                </Button>
              </>
            ) : (
              <>
                <Button variant="primary" size="sm" onClick={() => onReview(item.incident_id)}>
                  Review plan
                </Button>
                <Button variant="danger" size="sm" onClick={() => setConfirmReject(true)} disabled={busy !== null || !plan}>
                  Reject
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" href={paths.incident(item.incident_id)} icon={<FileSearch size={14} aria-hidden="true" />}>
              Evidence
            </Button>
          </>
        }
        extra={
          <>
            {refusal && (
              <div role="alert" className="rounded-control border border-red-line bg-red-soft">
                <ul className="m-0 list-none divide-y divide-line p-0">
                  <RefusalRow item={refusalFor(refusal)} headingLevel="h4" />
                </ul>
              </div>
            )}
            <MiniTimeline stages={stages} state={item.state} />
          </>
        }
      />
    </li>
  );
}

export function PendingApprovals({
  items,
  stages,
  loading,
  onReview,
  onChanged,
}: {
  items: IncidentListItem[];
  stages: Stage[];
  loading: boolean;
  onReview: (id: string) => void;
  onChanged: () => void;
}) {
  // One clock for every card, ticking only while there is something to count down.
  const now = useNow(items.length ? 1000 : 60_000);
  return (
    <section
      className={cx('approvals rounded-card border bg-surface', items.length ? 'border-amber-line' : 'border-line')}
      aria-labelledby="approvals-heading"
    >
      <header className="flex items-center gap-2 px-4 py-2.5">
        <h2 id="approvals-heading" className="text-sm font-semibold text-ink">
          Waiting for your decision
        </h2>
        {items.length > 0 && (
          <span className="rounded-control bg-amber-soft px-1.5 font-mono text-xs font-semibold tabular-nums text-amber">{items.length}</span>
        )}
        {items.length === 0 && !loading && (
          <p className="m-0 ml-2 inline-flex items-center gap-1.5 text-[13px] text-ink-muted">
            <CheckCircle2 size={14} aria-hidden="true" className="text-green-mark" />
            <b className="font-medium text-ink">Nothing is waiting on you.</b> Plans appear here the moment an investigation finishes.
          </p>
        )}
      </header>
      {loading ? (
        <div aria-busy="true" aria-label="Loading approvals" className="px-4 pb-4">
          <div className="skeleton" style={{ height: 120 }} />
        </div>
      ) : (
        items.length > 0 && (
          <ul className={cx('m-0 grid list-none gap-3 border-t border-line p-3', items.length > 1 && '@4xl:grid-cols-2')}>
            {items.map((item) => (
              <PendingApproval key={item.incident_id} item={item} stages={stages} now={now} onReview={onReview} onChanged={onChanged} />
            ))}
          </ul>
        )
      )}
    </section>
  );
}

/** What the executor checks around the change, read from the plan itself. */
function PlanChecks({ plan }: { plan: PlanResponse }) {
  const checks = [
    {
      title: 'Alias still where the plan found it',
      detail: (
        <>
          Applied only if <code>{plan.plan.alias_name}</code> is still at revision{' '}
          <code>{shortHash(plan.plan.expected_alias_revision_id)}</code>. Otherwise it is refused, not forced.
        </>
      ),
    },
    {
      title: 'Rollback target is the known-good version',
      detail: (
        <>
          Version {plan.plan.to_version}, fingerprint <code>{shortHash(plan.plan.good_version_fingerprint)}</code>.
        </>
      ),
    },
    {
      title: 'Verified after the change',
      detail: (
        <>
          Profile <code>{plan.plan.verification_profile}</code>: alias version, a canary invocation, and the canary result
          and hash.
        </>
      ),
    },
    {
      title: 'Replay is bounded',
      detail: `Only the ${plan.plan.replay_requests.length} request IDs in this plan are replayed.`,
    },
    {
      title: 'Your approval is pinned to this plan',
      detail: (
        <>
          Digest <code>{shortHash(plan.plan_digest)}</code>. If the plan or incident changes, the approval is refused.
        </>
      ),
    },
  ];
  return (
    <ul className="guardrails compact">
      {checks.map((check) => (
        <li key={check.title}>
          <ShieldCheck size={15} aria-hidden="true" />
          <div>
            <b>{check.title}</b>
            <p>{check.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ApprovalDrawer({
  incidentId,
  stages,
  onClose,
  onChanged,
}: {
  incidentId: string | null;
  stages: Stage[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const stream = useIncidentStream(incidentId);
  const { incident, error } = stream;
  const { plan } = usePlan(incidentId ?? '', `${incident?.version ?? 0}:${incidentId}`);

  return (
    <SlideOver
      open={incidentId !== null}
      onClose={onClose}
      title="Review recovery plan"
      subtitle={incidentId && <code>{incidentId}</code>}
      footer={
        incidentId && (
          <a className="text-button" href={paths.incident(incidentId)}>
            <ExternalLink size={14} aria-hidden="true" />
            Open the full incident, with evidence
          </a>
        )
      }
    >
      {error && !incident && (
        <div className="alert error" role="alert">
          <span aria-hidden="true">!</span>
          <div className="body">
            <h4>Could not load this incident</h4>
            <p>{error.message}</p>
          </div>
        </div>
      )}
      {!incident && !error && (
        <div aria-busy="true" aria-label="Loading plan">
          <div className="skeleton" style={{ height: 64 }} />
          <div className="skeleton" style={{ height: 180 }} />
        </div>
      )}
      {incident && (
        <>
          <div className="drawer-summary">
            <div>
              <p className="drawer-title">
                {incident.impact.failed_requests} failed requests in {incident.app_id}
              </p>
              <p className="drawer-meta">
                Version {incident.version}, updated {formatDateTime(incident.updated_at)}
              </p>
            </div>
            <StateBadge state={incident.state} />
          </div>
          <MiniTimeline stages={stages} state={incident.state} />
          {plan && (
            <>
              <h3 className="drawer-section">Checks around the change</h3>
              <PlanChecks plan={plan} />
            </>
          )}
          <DecisionSection
            incident={incident}
            embedded
            onChanged={() => {
              stream.reload();
              onChanged();
            }}
          />
        </>
      )}
    </SlideOver>
  );
}
