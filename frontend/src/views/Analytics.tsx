import { ChevronDown, Layers, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { StateBadge } from '../components/Badge';
import { Metrics } from '../components/dashboard/MetricsView';
import { describe } from '../components/pipeline/RunsTable';
import { activityFeed, commandMetrics, formatSpan, median, timingOf } from '../components/pipeline/derive';
import { stageOfEvent, stagesFor } from '../components/pipeline/stages';
import { eventLabel, formatDateTime, formatShortDateTime } from '../format';
import type { IncidentListState } from '../hooks';
import { useEventLog } from '../hooks';
import { paths } from '../router';
import { Pending, Unavailable } from '../components/ui/DataState';
import { PageHeader } from '../components/ui/PageHeader';
import type { Capabilities } from '../types';


/** Recovery timings from the event logs, then the incident trends. */
export function Performance({ capabilities, list }: { capabilities: Capabilities | null; list: IncidentListState }) {
  const log = useEventLog(list.items);
  const metrics = useMemo(() => commandMetrics(list.items, log.byIncident, capabilities), [list.items, log.byIncident, capabilities]);
  const rows = useMemo(
    () =>
      [...list.items]
        .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
        .map((item) => ({ item, timing: timingOf(log.byIncident[item.incident_id]) })),
    [list.items, log.byIncident],
  );
  const investigations = rows.map((row) => row.timing.investigationMs).filter((v): v is number => v !== null);
  const pending = log.loading;

  const figures = [
    {
      label: 'Median time to recovery',
      value: metrics.medianRecoveryMs === null ? null : formatSpan(metrics.medianRecoveryMs),
      note: metrics.timedRecoveries ? `${metrics.timedRecoveries} recoveries, first event to receipt` : 'No recovery has finished yet',
    },
    {
      label: 'Median approval wait',
      value: metrics.medianApprovalWaitMs === null ? null : formatSpan(metrics.medianApprovalWaitMs),
      note: metrics.medianApprovalWaitMs === null ? 'No plan has been approved yet' : 'Plan ready to execution start',
    },
    {
      label: 'Median investigation',
      value: investigations.length ? `${median(investigations)} ms` : null,
      note: `${investigations.length} investigations, as reported by the investigator`,
    },
    {
      label: 'Plan success rate',
      value: metrics.executionSuccess === null ? null : `${Math.round(metrics.executionSuccess * 100)}%`,
      note: metrics.executions ? `${metrics.recovered} of ${metrics.executions} executed plans recovered` : 'No plan has been run yet',
    },
  ];

  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <PageHeader
          title="Performance"
          intro="How long recoveries take, where they wait, and how incidents trend. Every figure is computed from the incidents and their events."
        />

        <section className="command-strip" aria-label="Recovery timings" aria-busy={pending || undefined}>
          <ul className="tiles primary">
            {figures.map((figure) => (
              <li key={figure.label}>
                <div className="tile large static">
                  <span className="tile-label">{figure.label}</span>
                  <span className="tile-value">
                    {/* The note under the figure says why it is missing. */}
                    {pending ? <Pending /> : figure.value === null ? <Unavailable /> : figure.value}
                  </span>
                  <span className="tile-note">{figure.note}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card runs spaced-block" aria-labelledby="timing-heading">
          <header className="card-head">
            <h2 id="timing-heading">Timing per run</h2>
            <p className="card-note">From each incident's event log</p>
          </header>
          {rows.length === 0 ? (
            <p className="card-empty">No runs yet.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Incident</th>
                    <th scope="col">State</th>
                    <th scope="col" className="num">
                      Investigation
                    </th>
                    <th scope="col" className="num">
                      Approval wait
                    </th>
                    <th scope="col" className="num">
                      Time to recovery
                    </th>
                    <th scope="col" className="num">
                      Run time
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ item, timing }) => (
                    <tr key={item.incident_id}>
                      <td>
                        <a href={paths.pipeline(item.incident_id)}>
                          <code>{item.incident_id}</code>
                        </a>
                      </td>
                      <td>
                        <StateBadge state={item.state} />
                      </td>
                      <td className="num">{timing.investigationMs === null ? '—' : `${timing.investigationMs} ms`}</td>
                      <td className="num">{formatSpan(timing.approvalWaitMs)}</td>
                      <td className="num">{formatSpan(timing.recoveryMs)}</td>
                      <td className="num">{formatSpan(timing.durationMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <header className="section-title spaced-block">
          <h2>Incident trends</h2>
          <p>Filter by period, application or status. The figures, charts and table below follow the filters.</p>
        </header>
        <div className="metrics-view">
          {list.items.length === 0 && !list.loading ? (
            <p className="card card-empty">Trends appear once the first incident is recorded.</p>
          ) : (
            <Metrics capabilities={capabilities} items={list.items} />
          )}
        </div>
      </div>
    </main>
  );
}

const PAGE = 100;

/** Every recorded event across incidents: the audit trail. */
export function History({ capabilities, list }: { capabilities: Capabilities | null; list: IncidentListState }) {
  const log = useEventLog(list.items);
  const stages = useMemo(() => stagesFor(capabilities?.agent_mode), [capabilities?.agent_mode]);
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('all');
  const [limit, setLimit] = useState(PAGE);

  const all = useMemo(() => activityFeed(list.items, log.byIncident, Number.POSITIVE_INFINITY), [list.items, log.byIncident]);
  const needle = query.trim().toLowerCase();
  const filtered = all.filter((entry) => {
    if (stage !== 'all' && stageOfEvent(entry.event.type) !== Number(stage)) return false;
    if (!needle) return true;
    return (
      entry.incidentId.toLowerCase().includes(needle) ||
      entry.event.type.toLowerCase().includes(needle) ||
      eventLabel(entry.event.type).toLowerCase().includes(needle) ||
      describe(entry.event).toLowerCase().includes(needle)
    );
  });

  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <PageHeader
          title="Execution history"
          intro="Every event the control API recorded, newest first. Decisions are recorded under the shared operator account."
        />

        <section className="card runs" aria-labelledby="history-heading">
          <header className="card-head">
            <h2 id="history-heading">Events</h2>
            <div className="card-head-tools history-tools" role="group" aria-label="Filter events">
              <label className="search-field">
                <Search size={15} aria-hidden="true" />
                <span className="visually-hidden">Search events</span>
                <input
                  type="search"
                  value={query}
                  placeholder="Incident, event or detail"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setLimit(PAGE);
                  }}
                />
              </label>
              <label className="picker">
                <span className="picker-icon" aria-hidden="true">
                  <Layers size={14} />
                </span>
                <span className="visually-hidden">Stage</span>
                <select
                  value={stage}
                  onChange={(event) => {
                    setStage(event.target.value);
                    setLimit(PAGE);
                  }}
                >
                  <option value="all">All stages</option>
                  {stages.slice(2).map((s) => (
                    <option key={s.key} value={s.n}>
                      Stage {s.n}: {s.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} aria-hidden="true" className="picker-chevron" />
              </label>
            </div>
          </header>
          <p className="card-note" role="status">
            {log.loading ? 'Loading events…' : `${filtered.length} of ${all.length} events`}
          </p>
          {log.error && (
            <p className="log-error" role="alert">
              Some event logs could not be loaded: {log.error.message}
            </p>
          )}
          {!log.loading && filtered.length === 0 ? (
            <p className="card-empty">{all.length ? 'No events match these filters.' : 'No events recorded yet.'}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Incident</th>
                    <th scope="col">Stage</th>
                    <th scope="col">Event</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, limit).map((entry) => (
                    <tr key={`${entry.incidentId}:${entry.event.event_id}`}>
                      <td>
                        <time dateTime={entry.event.occurred_at} title={formatDateTime(entry.event.occurred_at)}>
                          {formatShortDateTime(entry.event.occurred_at)}
                        </time>
                      </td>
                      <td>
                        <a href={paths.pipeline(entry.incidentId)}>
                          <code>{entry.incidentId}</code>
                        </a>
                      </td>
                      <td>
                        <span className="log-stage">{stages[stageOfEvent(entry.event.type) - 1]?.short}</span>
                      </td>
                      <td>{eventLabel(entry.event.type)}</td>
                      <td className="wrap muted-cell">{describe(entry.event) || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {filtered.length > limit && (
            <button type="button" className="button small spaced" onClick={() => setLimit((value) => value + PAGE)}>
              Show {Math.min(PAGE, filtered.length - limit)} more
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
