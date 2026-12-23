import { AnimatePresence, motion } from 'motion/react';
import { Check, ExternalLink, Pause, Play, Square, Terminal } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { StateBadge } from '../components/Badge';
import { describe } from '../components/pipeline/RunsTable';
import { formatSpan, median, timingOf } from '../components/pipeline/derive';
import { Pending, Unavailable } from '../components/ui/DataState';
import { PageHeader } from '../components/ui/PageHeader';
import type { Stage, StepStatus } from '../components/pipeline/stages';
import { STATUS_WORD, stageOfEvent, stagesFor, stepsFor } from '../components/pipeline/stages';
import { eventLabel, formatDateTime, formatShortDateTime, formatTime } from '../format';
import type { IncidentListState } from '../hooks';
import { useEventLog, useIncidentStream } from '../hooks';
import { navigate, paths } from '../router';
import type { Capabilities, Incident, IncidentEvent, IncidentListItem } from '../types';

const ICON: Partial<Record<StepStatus, ReactNode>> = {
  done: <Check size={15} aria-hidden="true" />,
  active: <Play size={13} aria-hidden="true" />,
  waiting: <Pause size={13} aria-hidden="true" />,
  halted: <Square size={12} aria-hidden="true" />,
};

/** Who does the work at each stage, and what it is allowed to touch. */
function stageFacts(n: number, incident: Incident, stub: boolean): { component: string; scope: string } {
  switch (n) {
    case 1:
      return { component: 'Control API (POST /v1/demo/runs)', scope: 'Creates a run record. Changes nothing in the application.' };
    case 2:
      return { component: 'Operator terminal', scope: 'CLI only. There is no API route or button that breaks the alias.' };
    case 3:
      return { component: 'Request dispatcher', scope: `Sends requests to ${incident.app_id} and opens an incident when they fail.` };
    case 4:
      return {
        component: stub ? 'Investigator (rules-based, no language model)' : 'Investigator (language model)',
        scope: 'Read-only: five MCP evidence tools. It cannot change anything.',
      };
    case 5:
      return { component: 'Planner, then a person', scope: 'The plan expires after 10 minutes. Only an approval lets stage 6 start.' };
    default:
      return { component: 'Executor and verifier (worker)', scope: 'One alias move with a revision check, then a bounded replay.' };
  }
}

/** Inputs and outputs worth showing for a stage, all read from the incident. */
function stageIO(n: number, incident: Incident, events: IncidentEvent[]): { label: string; value: ReactNode }[] {
  const find = (type: string) => events.find((event) => event.type === type)?.data ?? {};
  switch (n) {
    case 1:
      return [
        { label: 'Application', value: incident.app_id },
        { label: 'Demo run', value: <code>{incident.demo_run_id || 'none'}</code> },
      ];
    case 2:
      return [{ label: 'Observed by the API', value: 'No. Only its effect, the failures in stage 3, is recorded.' }];
    case 3: {
      const detected = find('incident.detected');
      return [
        { label: 'Failed requests', value: incident.impact.failed_requests },
        { label: 'Completed requests', value: incident.impact.completed_requests },
        { label: 'First failure', value: formatDateTime(incident.impact.first_failure_at) },
        { label: 'Failure kind', value: String(detected.failure_kind ?? '—') },
        { label: 'Service', value: incident.impact.service },
      ];
    }
    case 4: {
      const done = find('investigation.completed');
      return [
        { label: 'Assessment', value: String(done.assessment ?? incident.diagnosis?.assessment ?? '—') },
        { label: 'Recommended action', value: String(done.recommended_action ?? '—') },
        { label: 'Tool calls', value: String(done.tool_call_count ?? '—') },
        { label: 'Duration', value: typeof done.duration_ms === 'number' ? `${done.duration_ms} ms` : '—' },
        ...(incident.diagnosis ? [{ label: 'Diagnosis', value: incident.diagnosis.summary }] : []),
      ];
    }
    case 5: {
      const plan = find('plan.created');
      return [
        { label: 'Plan', value: <code>{String(plan.plan_id ?? incident.active_plan_id ?? '—')}</code> },
        { label: 'Change', value: plan.from_version ? `Version ${String(plan.from_version)} to ${String(plan.to_version)}` : '—' },
        { label: 'Requests to replay', value: String(plan.replay_request_count ?? '—') },
        { label: 'Plan expires', value: plan.expires_at ? formatDateTime(String(plan.expires_at)) : '—' },
      ];
    }
    default: {
      const reconciled = find('execution.reconciled');
      const outcomes = events.filter((event) => event.type === 'request.reconciled').map((event) => String(event.data.outcome));
      const receipt = find('receipt.created');
      return [
        { label: 'Applied version', value: String(reconciled.applied_version ?? '—') },
        {
          label: 'Replayed requests',
          value: outcomes.length ? `${outcomes.length} (${outcomes.filter((o) => o === 'completed').length} completed)` : '—',
        },
        { label: 'Receipt', value: receipt.receipt_id ? `${String(receipt.outcome)} · ${String(receipt.receipt_id)}` : '—' },
      ];
    }
  }
}

function StageDetail({
  stage,
  status,
  incident,
  events,
  stub,
}: {
  stage: Stage;
  status: StepStatus;
  incident: Incident;
  events: IncidentEvent[];
  stub: boolean;
}) {
  const own = events.filter((event) => stageOfEvent(event.type) === stage.n);
  const started = own[0]?.occurred_at ?? null;
  const ended = own.length ? own[own.length - 1].occurred_at : null;
  const facts = stageFacts(stage.n, incident, stub);
  const io = stageIO(stage.n, incident, events);

  return (
    <motion.section
      className={`node-detail status-${status}`}
      id={`node-detail-${stage.n}`}
      aria-labelledby={`node-detail-title-${stage.n}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <header className="node-detail-head">
        <h3 id={`node-detail-title-${stage.n}`}>
          Stage {stage.n}: {stage.label}
        </h3>
        <span className={`status-word status-${status}`}>{STATUS_WORD[status]}</span>
      </header>
      <div className="node-detail-grid">
        <dl className="node-facts">
          <div>
            <dt>Done by</dt>
            <dd>{facts.component}</dd>
          </div>
          <div>
            <dt>Allowed to</dt>
            <dd>{facts.scope}</dd>
          </div>
          <div>
            <dt>Timing</dt>
            <dd>
              {started
                ? `${formatTime(started)} to ${formatTime(ended)} · ${formatSpan(Date.parse(ended ?? started) - Date.parse(started))}`
                : 'No events recorded for this stage'}
            </dd>
          </div>
          {io.map((entry) => (
            <div key={entry.label}>
              <dt>{entry.label}</dt>
              <dd>{entry.value}</dd>
            </div>
          ))}
        </dl>
        <div className="node-events">
          <h4>Events</h4>
          {own.length === 0 ? (
            <p className="muted">
              {stage.n <= 2 ? 'This stage happens before the incident exists, so it has no events.' : 'Nothing recorded yet.'}
            </p>
          ) : (
            <ol>
              {own.map((event) => (
                <li key={event.event_id}>
                  <time dateTime={event.occurred_at} title={formatDateTime(event.occurred_at)}>
                    {formatTime(event.occurred_at)}
                  </time>
                  <div>
                    <b>{eventLabel(event.type)}</b>
                    {describe(event) && <p>{describe(event)}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
          {status === 'halted' && (
            <p className="node-error" role="note">
              This stage stopped. Open the incident to see why and what can be retried.
            </p>
          )}
          {(stage.n === 5 || stage.n === 6 || status === 'halted') && (
            <a className="text-button" href={paths.incident(incident.incident_id)}>
              <ExternalLink size={14} aria-hidden="true" />
              {stage.n === 5 && status === 'waiting' ? 'Review and decide in the workbench' : 'Open in the workbench'}
            </a>
          )}
        </div>
      </div>
    </motion.section>
  );
}

function PipelineGraph({ incidentId, stages, stub }: { incidentId: string; stages: Stage[]; stub: boolean }) {
  const { incident, events, loading, error } = useIncidentStream(incidentId);
  const [openStage, setOpenStage] = useState<number | null>(null);

  if (error) {
    return (
      <div className="alert error" role="alert">
        <span aria-hidden="true">!</span>
        <div className="body">
          <h4>This run could not be loaded</h4>
          <p>{error.message}</p>
        </div>
      </div>
    );
  }
  if (loading || !incident) {
    return (
      <div className="card" aria-busy="true" aria-label="Loading run">
        <div className="skeleton" style={{ height: 220 }} />
      </div>
    );
  }

  const steps = stepsFor(incident.state);
  const timing = timingOf(events);
  const current = openStage ?? (steps.findIndex((step) => step !== 'done' && step !== 'upcoming') + 1 || 6);

  return (
    <section className="card graph" aria-labelledby="graph-heading">
      <header className="graph-head">
        <div>
          <h2 id="graph-heading">
            <code>{incident.incident_id}</code>
          </h2>
          <p className="card-note">
            {incident.app_id} · version {incident.version} · started {formatShortDateTime(incident.created_at)} · run time{' '}
            {formatSpan(timing.durationMs)}
          </p>
        </div>
        <StateBadge state={incident.state} />
      </header>

      <ol className="graph-track" aria-label="Stages: select one for its details">
        {stages.map((stage, i) => {
          const status = steps[i];
          const selected = current === stage.n;
          return (
            <li key={stage.key} className={`graph-node status-${status}${selected ? ' selected' : ''}`}>
              <button
                type="button"
                aria-expanded={selected}
                aria-controls={selected ? `node-detail-${stage.n}` : undefined}
                onClick={() => setOpenStage(stage.n)}
              >
                <span className="graph-dot" aria-hidden="true">
                  {ICON[status] ?? (i === 1 ? <Terminal size={13} /> : stage.n)}
                </span>
                <span className="graph-label">{stage.label}</span>
                <span className="graph-status">{STATUS_WORD[status]}</span>
              </button>
              {i < stages.length - 1 && <span className={`graph-edge edge-${steps[i + 1]}`} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>

      <AnimatePresence mode="wait">
        <StageDetail
          key={current}
          stage={stages[current - 1]}
          status={steps[current - 1]}
          incident={incident}
          events={events}
          stub={stub}
        />
      </AnimatePresence>
    </section>
  );
}

/** One incident's run, stage by stage, with the events behind each stage. */
function runTitle(item: IncidentListItem): string {
  if (item.failed_requests > 0) {
    return `${item.failed_requests} failed request${item.failed_requests === 1 ? '' : 's'} in ${item.app_id}`;
  }
  return item.app_id;
}

export function Pipelines({
  capabilities,
  list,
  selectedId,
}: {
  capabilities: Capabilities | null;
  list: IncidentListState;
  selectedId: string | null;
}) {
  const stages = useMemo(() => stagesFor(capabilities?.agent_mode), [capabilities?.agent_mode]);
  const rows = useMemo(
    () => [...list.items].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)),
    [list.items],
  );
  const active = selectedId ?? rows[0]?.incident_id ?? null;
  const stub = !capabilities || capabilities.agent_mode === 'stub';
  const log = useEventLog(list.items);
  const summary = useMemo(() => {
    const recoveries: number[] = [];
    let events = 0;
    for (const item of list.items) {
      const incidentEvents = log.byIncident[item.incident_id];
      if (!incidentEvents) continue;
      events += incidentEvents.length;
      const { recoveryMs } = timingOf(incidentEvents);
      if (recoveryMs !== null) recoveries.push(recoveryMs);
    }
    return { recovery: median(recoveries), recovered: recoveries.length, events };
  }, [list.items, log.byIncident]);

  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <PageHeader
          title="Pipelines"
          intro="Each run through the six stages, with who did the work, what it was allowed to touch and the events it recorded."
          meta={
            rows.length > 0 && (
              <ul className="page-facts" aria-label="All runs">
                <li>
                  <span className="page-fact-label">Runs</span>
                  {rows.length}
                </li>
                <li
                  title={`Median from the first event to the recovery receipt, across ${summary.recovered} recovered run${summary.recovered === 1 ? '' : 's'}`}
                >
                  <span className="page-fact-label">Median time to recovery</span>
                  {log.loading ? (
                    <Pending />
                  ) : summary.recovered === 0 ? (
                    <Unavailable reason="no recoveries yet" />
                  ) : (
                    formatSpan(summary.recovery)
                  )}
                </li>
                <li title="Every stage writes to the incident's event log">
                  <span className="page-fact-label">Events recorded</span>
                  {log.loading ? <Pending /> : summary.events}
                </li>
              </ul>
            )
          }
        />

        {list.loading && rows.length === 0 ? (
          <div className="card" aria-busy="true" aria-label="Loading runs">
            <div className="skeleton" style={{ height: 240 }} />
          </div>
        ) : rows.length === 0 ? (
          <p className="card card-empty">
            No runs yet. Start one from the <a href={paths.overview}>Overview</a>.
          </p>
        ) : (
          <div className="pipelines-layout">
            <nav className="card run-picker" aria-label="Runs">
              <label className="visually-hidden" htmlFor="run-select">
                Run
              </label>
              <select
                id="run-select"
                className="run-select"
                value={active ?? ''}
                onChange={(event) => navigate(paths.pipeline(event.target.value))}
              >
                {rows.map((item) => (
                  <option key={item.incident_id} value={item.incident_id}>
                    {runTitle(item)}
                  </option>
                ))}
              </select>
              <ul>
                {rows.map((item) => (
                  <li key={item.incident_id}>
                    <a href={paths.pipeline(item.incident_id)} aria-current={item.incident_id === active ? 'true' : undefined}>
                      <strong className="run-title">{runTitle(item)}</strong>
                      <span className="run-meta">
                        <StateBadge state={item.state} />
                        <small>{formatShortDateTime(item.updated_at)}</small>
                      </span>
                      <code className="run-id">{item.incident_id}</code>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            {active && <PipelineGraph key={active} incidentId={active} stages={stages} stub={stub} />}
          </div>
        )}
      </div>
    </main>
  );
}
