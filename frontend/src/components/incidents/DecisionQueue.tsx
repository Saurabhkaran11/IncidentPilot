import { ArrowRight, Inbox } from 'lucide-react';

import type { IncidentListItem, PlanResponse } from '../../types';
import { StateBadge } from '../Badge';
import { Expiry, usePlan } from '../pipeline/Approvals';

/** The exact alias move a plan would make, as the plan states it. */
export function AliasDiff({ plan }: { plan: PlanResponse }) {
  return (
    <span
      className="alias-diff"
      title={`${plan.plan.function_name}, alias ${plan.plan.alias_name}: version ${plan.plan.from_version} to ${plan.plan.to_version}`}
    >
      <span className="alias-name">alias {plan.plan.alias_name}</span>
      <code className="from">v{plan.plan.from_version}</code>
      <ArrowRight size={12} aria-label="to" />
      <code className="to">v{plan.plan.to_version}</code>
    </span>
  );
}

function QueueRow({
  item,
  selected,
  now,
  onSelect,
}: {
  item: IncidentListItem;
  selected: boolean;
  now: number;
  onSelect: (id: string) => void;
}) {
  const { plan, error } = usePlan(item.incident_id, item.updated_at);
  return (
    <li className="queue-row">
      <button type="button" aria-current={selected} onClick={() => onSelect(item.incident_id)}>
        <span className="queue-row-top">
          <StateBadge state={item.state} />
          {plan && <AliasDiff plan={plan} />}
        </span>
        <span className="queue-row-title">
          {item.failed_requests} failed request{item.failed_requests === 1 ? '' : 's'} in {item.app_id}
        </span>
        <code className="queue-row-id" title={item.incident_id}>
          {item.incident_id}
        </code>
        {error ? <span className="sla muted text-xs">Plan did not load</span> : <Expiry plan={plan} now={now} className="text-xs" />}
      </button>
    </li>
  );
}

/** Incidents waiting for a person, first in the pane, each with its plan's clock. */
export function DecisionQueue({
  items,
  selectedId,
  now,
  onSelect,
}: {
  items: IncidentListItem[];
  selectedId: string | null;
  now: number;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="decision-queue" aria-labelledby="decision-queue-heading">
      <div className="pane-header">
        <h2 id="decision-queue-heading">
          <Inbox size={14} aria-hidden="true" /> Awaiting your decision
        </h2>
        <span className="queue-count" aria-label={`${items.length} waiting`}>
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="queue-empty">Nothing is waiting. Plans appear here when an investigation finishes.</p>
      ) : (
        <ul className="queue-rows">
          {items.map((item) => (
            <QueueRow key={item.incident_id} item={item} selected={item.incident_id === selectedId} now={now} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </section>
  );
}
