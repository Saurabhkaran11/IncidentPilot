import { CheckCircle2, Clock, ExternalLink, FileSearch, Inbox, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { ApiError, api, newIdempotencyKey } from '../../api';
import { formatCountdown, formatDateTime, shortHash } from '../../format';
import { useIncidentStream, useNow } from '../../hooks';
import { paths } from '../../router';
import type { Incident, IncidentListItem, IncidentState, PlanResponse } from '../../types';
import { StateBadge } from '../Badge';
import { DecisionSection } from '../DecisionSection';
import { SlideOver } from '../SlideOver';
import { PanelHead } from '../overview/PanelHead';
import { CopyId } from '../ui/CopyId';
import type { Stage } from './stages';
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

export function MiniTimeline({ stages, state }: { stages: Stage[]; state: IncidentState }) {
  const steps = stepsFor(state);
  return (
    <ol className="mini-timeline" aria-label="Pipeline stages">
      {stages.map((stage, i) => (
        <li key={stage.key} className={`status-${steps[i]}`}>
          <span className="mini-dot" aria-hidden="true" />
          <span className="mini-label">{stage.label}</span>
          <span className="visually-hidden">: {STATUS_WORD[steps[i]]}</span>
        </li>
      ))}
    </ol>
  );
}

/** A ring that empties with the plan's real lifetime: amber under two minutes. */
function ExpiryRing({ plan, now }: { plan: PlanResponse; now: number }) {
  const created = Date.parse(plan.plan.created_at);
  const expires = Date.parse(plan.presentation.expires_at);
  const life = Math.max(1, expires - created);
  const left = Math.max(0, expires - now);
  const fraction = Math.min(1, left / life);
  const r = 7;
  const c = 2 * Math.PI * r;
  return (
    <svg className={`expiry-ring${left < 120_000 ? ' urgent' : ''}`} viewBox="0 0 18 18" width="16" height="16" aria-hidden="true">
      <circle cx="9" cy="9" r={r} className="track" />
      <circle cx="9" cy="9" r={r} className="fill" strokeDasharray={c} strokeDashoffset={c * (1 - fraction)} />
    </svg>
  );
}

export function Expiry({ plan, now }: { plan: PlanResponse | null; now: number }) {
  if (!plan) return <span className="sla muted">Plan loading…</span>;
  const left = new Date(plan.presentation.expires_at).getTime() - now;
  if (left <= 0) {
    return (
      <span className="sla expired" title={formatDateTime(plan.presentation.expires_at)}>
        <Clock size={13} aria-hidden="true" />
        Plan expired. Re-investigate to continue.
      </span>
    );
  }
  return (
    <span className={left < 120_000 ? 'sla urgent' : 'sla'} title={formatDateTime(plan.presentation.expires_at)}>
      <ExpiryRing plan={plan} now={now} />
      Expires in {formatCountdown(plan.presentation.expires_at, now)}
    </span>
  );
}

function ApprovalCard({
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
    <li className={`approval${expired ? ' is-expired' : ''}`}>
      <div className="approval-main">
        <div className="approval-head">
          <CopyId value={item.incident_id} className="approval-id" />
          <StateBadge state={item.state} />
        </div>
        <p className="approval-title">
          {item.failed_requests} failed {item.failed_requests === 1 ? 'request' : 'requests'} in {item.app_id}
        </p>
        <p className="approval-meta">
          {/* Counted from when the plan was created, not the incident's last update. */}
          <span title={plan ? `Plan ready ${formatDateTime(plan.plan.created_at)}` : undefined}>
            {plan ? `Waiting ${waited(plan.plan.created_at, now)}` : 'Waiting…'}
          </span>
          {error ? <span className="sla muted">Plan unavailable: {error.message}</span> : <Expiry plan={plan} now={now} />}
        </p>
        {plan && (
          <p className="approval-diff">
            alias <code>{plan.plan.alias_name}</code> <span className="from">v{plan.plan.from_version}</span>
            <span aria-hidden="true"> → </span>
            <span className="visually-hidden"> to </span>
            <span className="to">v{plan.plan.to_version}</span>
          </p>
        )}
        <dl className="approval-facts">
          <div>
            <dt>Affected service</dt>
            <dd>{service ?? '…'}</dd>
          </div>
          <div>
            <dt>Change</dt>
            <dd>{plan ? `One alias move, replay ${plan.plan.replay_requests.length} requests` : '…'}</dd>
          </div>
          <div>
            <dt>Approver</dt>
            <dd>Operator role (shared)</dd>
          </div>
        </dl>
        {refusal && (
          <p className="approval-refusal" role="alert">
            Refused ({refusal.code}): {refusal.message}
          </p>
        )}
        <div className="approval-actions">
          {expired ? (
            <button
              type="button"
              className="button primary small"
              onClick={() => void reinvestigate()}
              disabled={busy !== null || !incident}
            >
              <RefreshCw size={14} aria-hidden="true" />
              {busy === 'investigate' ? 'Queueing…' : 'Re-investigate'}
            </button>
          ) : confirmReject ? (
            <>
              <button
                type="button"
                className="button danger small"
                onClick={() => void reject()}
                disabled={busy !== null || !plan}
              >
                {busy === 'reject' ? 'Rejecting…' : 'Confirm reject'}
              </button>
              <button type="button" className="button small" onClick={() => setConfirmReject(false)} disabled={busy !== null}>
                Keep plan
              </button>
            </>
          ) : (
            <>
              <button type="button" className="button primary small" onClick={() => onReview(item.incident_id)}>
                Review plan
              </button>
              <button
                type="button"
                className="button small"
                onClick={() => setConfirmReject(true)}
                disabled={busy !== null || !plan}
              >
                Reject
              </button>
            </>
          )}
          <a className="text-button" href={paths.incident(item.incident_id)}>
            <FileSearch size={14} aria-hidden="true" />
            Evidence
          </a>
        </div>
      </div>
      <MiniTimeline stages={stages} state={item.state} />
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
    <section className="card approvals" aria-labelledby="approvals-heading">
      <PanelHead id="approvals-heading" title="Pending approvals" icon={Inbox} tone="amber" count={items.length} />
      {loading ? (
        <div aria-busy="true" aria-label="Loading approvals">
          <div className="skeleton" style={{ height: 120 }} />
        </div>
      ) : items.length === 0 ? (
        <div className="empty">
          <CheckCircle2 size={20} aria-hidden="true" />
          <p>
            <b>Nothing is waiting on you.</b> Plans appear here the moment an investigation finishes.
          </p>
        </div>
      ) : (
        <ul className="approval-list">
          {items.map((item) => (
            <ApprovalCard
              key={item.incident_id}
              item={item}
              stages={stages}
              now={now}
              onReview={onReview}
              onChanged={onChanged}
            />
          ))}
        </ul>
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
