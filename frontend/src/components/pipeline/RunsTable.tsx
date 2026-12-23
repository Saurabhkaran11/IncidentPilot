import { ArrowDown, ArrowUp, ChevronRight, ListChecks, X } from 'lucide-react';
import { motion } from 'motion/react';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { ApiError, api } from '../../api';
import { STATE_META, eventLabel, formatDateTime, formatShortDateTime, formatTime } from '../../format';
import { eventsFor } from '../../hooks';
import { paths } from '../../router';
import type { Incident, IncidentEvent, IncidentListItem } from '../../types';
import { StateBadge } from '../Badge';
import { PanelHead } from '../overview/PanelHead';
import { formatSpan } from './derive';
import type { Stage } from './stages';
import { STATUS_WORD, stageOfEvent, stepsFor } from './stages';

export function StageProgress({ stages, item }: { stages: Stage[]; item: IncidentListItem }) {
  const steps = stepsFor(item.state);
  const label = stages.map((stage, i) => `${stage.short} ${STATUS_WORD[steps[i]]}`).join(', ');
  return (
    <span className="stage-progress" role="img" aria-label={label} title={label}>
      {steps.map((status, i) => (
        <i key={stages[i].key} className={`status-${status}`} />
      ))}
    </span>
  );
}

/** Event fields worth showing; ids of operations are noise here. */
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** One field as a person reads it: dates in local time, yes/no, list sizes. */
function fieldText(value: unknown): string {
  if (Array.isArray(value)) return `${value.length}`;
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  const text = String(value);
  return ISO_TIME.test(text) ? formatShortDateTime(text) : text;
}

export function describe(event: IncidentEvent): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(event.data)) {
    if (value === null || value === undefined || key === 'operation_id') continue;
    const text = fieldText(value);
    if (text.length > 64) continue;
    parts.push(`${key.replace(/_/g, ' ')}: ${text}`);
  }
  return parts.join(', ');
}

function RunLog({ incidentId, stages, cached }: { incidentId: string; stages: Stage[]; cached?: IncidentEvent[] }) {
  const [incident, setIncident] = useState<Incident | null>(null);
  const [fetched, setFetched] = useState<IncidentEvent[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  // The Overview already holds every event of every listed incident; only
  // fetch (all pages) when that log is not there.
  const events = cached ?? fetched;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [detail, all] = await Promise.all([api.getIncident(incidentId), cached ? Promise.resolve(null) : eventsFor(incidentId)]);
        if (cancelled) return;
        setIncident(detail);
        if (all) setFetched(all);
      } catch (caught) {
        if (!cancelled) setError(caught as ApiError);
      }
    })();
    return () => {
      cancelled = true;
    };
    // `cached` only decides whether to fetch the log; a newer cached log needs no refetch.
  }, [incidentId]);

  if (error) {
    return (
      <p className="log-error" role="alert">
        Could not load the execution log: {error.message}
      </p>
    );
  }
  if (!events || !incident) {
    return (
      <div aria-busy="true" aria-label="Loading execution log">
        <div className="skeleton" style={{ height: 80 }} />
      </div>
    );
  }

  const decided = events.some((event) => event.type === 'decision.recorded' || event.type.startsWith('execution.'));

  return (
    <div className="run-log">
      <div className="run-log-events">
        <h4>Execution log</h4>
        {events.length === 0 ? (
          <p className="muted">No events recorded yet.</p>
        ) : (
          <ol>
            {events.map((event) => {
              const stage = stages[stageOfEvent(event.type) - 1];
              return (
                <li key={event.event_id}>
                  <time dateTime={event.occurred_at} title={formatDateTime(event.occurred_at)}>
                    {formatTime(event.occurred_at)}
                  </time>
                  <span className="log-stage">{stage.short}</span>
                  <div>
                    <b>{eventLabel(event.type)}</b>
                    {describe(event) && <p>{describe(event)}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <div className="run-log-audit">
        <h4>Audit</h4>
        <dl>
        <div>
          <dt>Decided by</dt>
          <dd>{decided ? 'The shared operator. This build does not record which account approved.' : 'No decision yet'}</dd>
        </div>
        <div>
          <dt>Demo run</dt>
          <dd>
            <code>{incident.demo_run_id}</code>
          </dd>
        </div>
        <div>
          <dt>Mode</dt>
          <dd>{incident.mode === 'fixture' ? 'Simulation (fixtures)' : 'Live AWS'}</dd>
        </div>
        <div>
          <dt>Incident version</dt>
          <dd>{incident.version}</dd>
        </div>
        <div>
          <dt>First failure</dt>
          <dd>{formatDateTime(incident.impact.first_failure_at)}</dd>
        </div>
        <div>
          <dt>Events</dt>
          <dd>{events.length}</dd>
        </div>
        {incident.latest_receipt_id && (
          <div>
            <dt>Receipt</dt>
            <dd>
              <code>{incident.latest_receipt_id}</code>
            </dd>
          </div>
        )}
        </dl>
        <a className="text-button" href={paths.incident(incident.incident_id)}>
          Open in the workbench
        </a>
      </div>
    </div>
  );
}

/** The state badge, with a short highlight when the state changes while on screen (not on first paint). */
function StateFlash({ state }: { state: IncidentListItem['state'] }) {
  const first = useRef(state);
  const changed = state !== first.current;
  return (
    <motion.span
      key={state}
      className="state-flash"
      initial={changed ? { backgroundColor: 'rgba(53, 99, 240, 0.22)' } : false}
      animate={{ backgroundColor: 'rgba(53, 99, 240, 0)' }}
      transition={{ duration: 1.4 }}
    >
      <StateBadge state={state} />
    </motion.span>
  );
}

type SortKey = 'incident' | 'app' | 'failed' | 'duration' | 'updated';
type SortDir = 'ascending' | 'descending';

const PAGE = 12;

function SortHeader({
  label,
  column,
  sort,
  onSort,
  numeric,
}: {
  label: ReactNode;
  column: SortKey;
  sort: { key: SortKey; dir: SortDir };
  onSort: (key: SortKey) => void;
  numeric?: boolean;
}) {
  const active = sort.key === column;
  return (
    <th scope="col" className={numeric ? 'num' : undefined} aria-sort={active ? sort.dir : 'none'}>
      <button type="button" className={`sort-button${active ? ' active' : ''}`} onClick={() => onSort(column)}>
        {label}
        {active ? (
          sort.dir === 'ascending' ? (
            <ArrowUp size={12} aria-hidden="true" />
          ) : (
            <ArrowDown size={12} aria-hidden="true" />
          )
        ) : (
          <ArrowDown size={12} aria-hidden="true" className="sort-idle" />
        )}
      </button>
    </th>
  );
}

export function RunsTable({
  items,
  stages,
  filter,
  onClearFilter,
  durations,
  events,
  failed,
  scope = null,
}: {
  items: IncidentListItem[];
  stages: Stage[];
  /** A pipeline stage, or a state picked from a key figure. */
  filter: { kind: 'stage'; stage: number } | { kind: 'state'; label: string } | null;
  onClearFilter: () => void;
  /** First event to last, per incident; missing while the event log loads. */
  durations?: Record<string, number | null>;
  /** The full event log per incident, when the page already holds it. */
  events?: Record<string, IncidentEvent[]>;
  /** Incidents whose event log could not be loaded. */
  failed?: ReadonlySet<string>;
  /** The chosen period as a phrase ("in the last 7 days"), or null for all time. */
  scope?: string | null;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'updated', dir: 'descending' });
  const [showAll, setShowAll] = useState(false);
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onSort = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === 'ascending' ? 'descending' : 'ascending' }
        : // Text sorts A to Z first; numbers and dates biggest or newest first.
          { key, dir: key === 'incident' || key === 'app' ? 'ascending' : 'descending' },
    );

  const valueOf = (item: IncidentListItem): string | number => {
    switch (sort.key) {
      case 'incident':
        return item.incident_id;
      case 'app':
        return item.app_id;
      case 'failed':
        return item.failed_requests;
      case 'duration':
        return durations?.[item.incident_id] ?? -1;
      default:
        return Date.parse(item.updated_at);
    }
  };
  const rows = [...items].sort((a, b) => {
    const x = valueOf(a);
    const y = valueOf(b);
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return (sort.dir === 'ascending' ? order : -order) || Date.parse(b.updated_at) - Date.parse(a.updated_at);
  });
  const visible = showAll ? rows : rows.slice(0, PAGE);

  const durationCell = (item: IncidentListItem) => {
    if (durations && item.incident_id in durations) return formatSpan(durations[item.incident_id]);
    if (failed?.has(item.incident_id)) return <span title="The event log could not be loaded">—</span>;
    return '…';
  };

  return (
    <section className="card runs" aria-labelledby="runs-heading">
      <PanelHead id="runs-heading" title="Recent pipeline runs" icon={ListChecks} tone="blue">
          {filter !== null && (
            <button type="button" className="filter-chip" onClick={onClearFilter}>
              {filter.kind === 'stage' ? `Stage ${filter.stage}: ${stages[filter.stage - 1].label}` : filter.label}
              <X size={13} aria-hidden="true" />
              <span className="visually-hidden">, clear filter</span>
            </button>
          )}
          <a href={paths.incidents}>Open the workbench</a>
      </PanelHead>
      {rows.length === 0 ? (
        <p className="card-empty">
          {scope
            ? filter !== null
              ? filter.kind === 'stage'
                ? `No incidents at this stage were updated ${scope}.`
                : `No ${filter.label.toLowerCase()} runs were updated ${scope}.`
              : `No runs were updated ${scope}. Choose a longer period to see earlier ones.`
            : filter !== null
              ? filter.kind === 'stage'
                ? 'No incidents are at this stage right now.'
                : `No ${filter.label.toLowerCase()} runs right now.`
              : 'No runs yet. Start one with the pipeline runner.'}
        </p>
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="visually-hidden">Details</span>
                  </th>
                  <SortHeader label="Incident" column="incident" sort={sort} onSort={onSort} />
                  <SortHeader label="Application" column="app" sort={sort} onSort={onSort} />
                  <th scope="col">Pipeline</th>
                  <SortHeader label="Failed requests" column="failed" sort={sort} onSort={onSort} numeric />
                  <SortHeader label="Duration" column="duration" sort={sort} onSort={onSort} numeric />
                  <SortHeader label="Last updated" column="updated" sort={sort} onSort={onSort} numeric />
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => {
                  const expanded = open.has(item.incident_id);
                  const panelId = `log-${item.incident_id}`;
                  return (
                    <Fragment key={item.incident_id}>
                      <tr className={expanded ? 'expanded' : undefined} data-state={item.state}>
                        <td className="expand-cell">
                          <button
                            type="button"
                            className="expand"
                            aria-expanded={expanded}
                            aria-controls={expanded ? panelId : undefined}
                            aria-label={`${expanded ? 'Hide' : 'Show'} execution log for ${item.incident_id}`}
                            onClick={() => toggle(item.incident_id)}
                          >
                            <ChevronRight size={16} aria-hidden="true" />
                          </button>
                        </td>
                        <td>
                          <a href={paths.pipeline(item.incident_id)} title={STATE_META[item.state].blurb}>
                            <code className="run-id" title={item.incident_id}>
                              {item.incident_id}
                            </code>
                          </a>
                        </td>
                        <td>{item.app_id}</td>
                        <td>
                          <span className="pipeline-cell">
                            <StageProgress stages={stages} item={item} />
                            <StateFlash state={item.state} />
                          </span>
                        </td>
                        <td className="num">{item.failed_requests}</td>
                        <td className="num" title="First event to the latest one">
                          {durationCell(item)}
                        </td>
                        <td className="num">
                          <time dateTime={item.updated_at} title={formatDateTime(item.updated_at)}>
                            {formatShortDateTime(item.updated_at)}
                          </time>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="log-row" id={panelId}>
                          <td colSpan={7}>
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              transition={{ duration: 0.2 }}
                              style={{ overflow: 'hidden' }}
                            >
                              <RunLog incidentId={item.incident_id} stages={stages} cached={events?.[item.incident_id]} />
                            </motion.div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <footer className="runs-foot">
            <span role="status">
              {rows.length > PAGE && !showAll ? `Showing ${PAGE} of ${rows.length} runs` : `${rows.length} ${rows.length === 1 ? 'run' : 'runs'}`}
            </span>
            {rows.length > PAGE && (
              <button type="button" className="text-button" onClick={() => setShowAll((value) => !value)}>
                {showAll ? `Show the latest ${PAGE}` : `Show all ${rows.length}`}
              </button>
            )}
          </footer>
        </>
      )}
    </section>
  );
}
