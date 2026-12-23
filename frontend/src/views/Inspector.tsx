import { useMemo } from 'react';
import type { ReactNode } from 'react';

import { GUARDRAILS, environmentLabel } from '../components/EnvironmentDrawer';
import {
  MAX_REPLAY_REQUESTS,
  PLAN_TTL_MINUTES,
  commandMetrics,
  formatSpan,
  percentile,
  timingOf,
} from '../components/pipeline/derive';
import { Pending, Stale, Unavailable } from '../components/ui/DataState';
import { useEventLog } from '../hooks';
import type { IncidentListState } from '../hooks';
import { paths } from '../router';
import type { Capabilities } from '../types';

/*
 * The 3x3 collage inspector: every module of the console on one screen, each
 * tile a live summary of the same data its page shows, with a link into it.
 * Nothing here is a mock: a figure still loading says Loading, and one the
 * API cannot supply says "Not available" and why.
 */

interface Fact {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

interface Tile {
  n: number;
  title: string;
  group: 'Workspace' | 'Analytics' | 'Administration';
  href: string;
  facts: Fact[];
  note: string;
}

const MCP_TOOL_COUNT = 5;

export function Inspector({ capabilities, list }: { capabilities: Capabilities | null; list: IncidentListState }) {
  const log = useEventLog(list.items);
  const metrics = useMemo(() => commandMetrics(list.items, log.byIncident, capabilities), [list.items, log.byIncident, capabilities]);

  const derived = useMemo(() => {
    const durations: number[] = [];
    let events = 0;
    let receipts = 0;
    let toolCalls = 0;
    let lastAt: number | null = null;
    for (const item of list.items) {
      const own = log.byIncident[item.incident_id];
      if (!own) continue;
      events += own.length;
      receipts += own.filter((event) => event.type === 'receipt.created').length;
      const timing = timingOf(own);
      if (timing.durationMs !== null) durations.push(timing.durationMs);
      if (timing.toolCalls !== null) toolCalls += timing.toolCalls;
      if (timing.lastAt !== null && (lastAt === null || timing.lastAt > lastAt)) lastAt = timing.lastAt;
    }
    const waiting = [...list.items]
      .filter((item) => item.state === 'awaiting_approval')
      .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at));
    return { p95: percentile(durations, 95), runs: durations.length, events, receipts, toolCalls, lastAt, oldestWaiting: waiting[0] ?? null };
  }, [list.items, log.byIncident]);

  const loading = list.loading || log.loading;
  // Pending, unavailable and zero must never look alike: a missing figure is
  // either still loading or not available (with why); 0 is a real count.
  const missing = (reason: string): ReactNode => (loading ? <Pending /> : <Unavailable reason={reason} />);
  const dash = (value: number | null, reason = 'no data from the API') => (value === null ? missing(reason) : String(value));
  const span = (ms: number | null, reason: string) => (ms === null ? missing(reason) : formatSpan(ms));
  const pct = (value: number | null, reason: string) => (value === null ? missing(reason) : `${Math.round(value * 100)}%`);
  const caps = (on: (c: Capabilities) => string): ReactNode => (capabilities ? on(capabilities) : <Pending />);
  const stub = !capabilities || capabilities.agent_mode === 'stub';
  const capsLabel: ReactNode =
    metrics.capabilitiesOn !== null && metrics.capabilitiesTotal !== null ? (
      `${metrics.capabilitiesOn} of ${metrics.capabilitiesTotal}`
    ) : capabilities ? (
      <Unavailable reason="not reported" />
    ) : (
      <Pending />
    );

  const tiles: Tile[] = [
    {
      n: 1,
      title: 'Overview',
      group: 'Workspace',
      href: paths.overview,
      facts: [
        { label: 'Incidents', value: dash(metrics.total) },
        { label: 'Awaiting approval', value: dash(metrics.awaiting) },
        { label: 'Median recovery', value: span(metrics.medianRecoveryMs, 'no recoveries yet') },
        { label: 'Execution success', value: pct(metrics.executionSuccess, 'no runs finished') },
      ],
      note: 'Key figures, the six-stage pipeline, pending approvals and live activity.',
    },
    {
      n: 2,
      title: 'Incidents',
      group: 'Workspace',
      href: derived.oldestWaiting ? paths.incident(derived.oldestWaiting.incident_id) : paths.incidents,
      facts: [
        { label: 'Waiting for a decision', value: dash(metrics.awaiting) },
        { label: 'Oldest waiting', value: derived.oldestWaiting?.incident_id ?? 'None', mono: true },
        { label: 'Plan lifetime', value: `${PLAN_TTL_MINUTES} min` },
        { label: 'Rejected', value: dash(metrics.rejected) },
      ],
      note: 'Each approval is checked against the plan fingerprint and refused once the plan expires.',
    },
    {
      n: 3,
      title: 'Pipelines',
      group: 'Workspace',
      href: paths.pipelines,
      facts: [
        { label: 'Runs with events', value: dash(derived.runs) },
        { label: 'p95 run time', value: span(derived.p95, 'no timed runs') },
        { label: 'Stages', value: '6' },
        { label: 'Events recorded', value: dash(derived.events) },
      ],
      note: 'Create run, fault injection (terminal only), request burst, investigation, plan, verified recovery.',
    },
    {
      n: 4,
      title: 'AI agents',
      group: 'Workspace',
      href: paths.agents,
      facts: [
        { label: 'Investigator', value: caps(() => (stub ? 'Rules' : 'Model')) },
        { label: 'Evidence tools', value: `${MCP_TOOL_COUNT} read-only` },
        { label: 'Write tools', value: '0' },
        { label: 'Tool calls', value: dash(derived.toolCalls) },
      ],
      note: stub ? 'Rules-based in this build: no language model is called.' : 'Investigates with a language model through read-only tools.',
    },
    {
      n: 5,
      title: 'Playbooks',
      group: 'Workspace',
      href: paths.playbooks,
      facts: [
        { label: 'Active playbooks', value: dash(metrics.activePlaybooks) },
        { label: 'Guardrails', value: String(GUARDRAILS.length) },
        { label: 'Changes', value: 'One alias move' },
        { label: 'Replay cap', value: `${MAX_REPLAY_REQUESTS} requests` },
      ],
      note: 'Roll back a Lambda alias: starts on failed requests, needs approval, leaves a receipt.',
    },
    {
      n: 6,
      title: 'Integrations',
      group: 'Workspace',
      href: paths.integrations,
      facts: [
        { label: 'Capabilities on', value: capsLabel },
        { label: 'Environment', value: caps(environmentLabel) },
        { label: 'Evidence over MCP', value: caps((c) => (c.features.mcp_evidence ? 'On' : 'Off')) },
        { label: 'AgentCore', value: caps((c) => (c.features.agentcore_runtime ? 'On' : 'Off')) },
      ],
      note: 'Sources are set when the control API starts; nothing is connected from the browser.',
    },
    {
      n: 7,
      title: 'Performance',
      group: 'Analytics',
      href: paths.performance,
      facts: [
        { label: 'Median recovery', value: span(metrics.medianRecoveryMs, 'no recoveries yet') },
        { label: 'Recovery success', value: pct(metrics.executionSuccess, 'no runs finished') },
        { label: 'Median approval wait', value: span(metrics.medianApprovalWaitMs, 'no approvals yet') },
        { label: 'Timed recoveries', value: dash(metrics.timedRecoveries) },
      ],
      note: 'Timings come from each incident’s event log.',
    },
    {
      n: 8,
      title: 'Execution history',
      group: 'Analytics',
      href: paths.history,
      facts: [
        { label: 'Events', value: dash(derived.events) },
        { label: 'Receipts', value: dash(derived.receipts) },
        {
          label: 'Last event',
          value: derived.lastAt === null ? missing('no events yet') : new Date(derived.lastAt).toLocaleTimeString(),
          mono: derived.lastAt !== null,
        },
        { label: 'Log', value: 'Append-only' },
      ],
      note: 'Every event across incidents. It is also the audit trail.',
    },
    {
      n: 9,
      title: 'Settings',
      group: 'Administration',
      href: paths.settings,
      facts: [
        { label: 'Role', value: 'Operator' },
        { label: 'Environment lock', value: 'Set at start' },
        { label: 'API schema', value: caps((c) => `v${c.schema_version}`), mono: Boolean(capabilities) },
        { label: 'Team access', value: 'Not built' },
      ],
      note: 'Profile, session and environment. Team roles, API keys and webhooks need server accounts first.',
    },
  ];

  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <header className="overview-head">
          <div className="overview-title">
            <h1>Collage inspector</h1>
            <p className="page-intro">All nine modules at once, each showing the same live data as its page.</p>
            <ul className="page-facts" aria-label="Context">
              <li>
                <span className="page-fact-label">Environment</span>
                {capabilities ? environmentLabel(capabilities) : <Pending />}
              </li>
              <li>
                <span className="page-fact-label">Capabilities</span>
                {capsLabel}
              </li>
              <li>
                <span className="page-fact-label">Synced</span>
                {list.syncedAt === null ? (
                  <Pending />
                ) : list.loading || list.error ? (
                  <Stale at={list.syncedAt} />
                ) : (
                  <time className="mono" dateTime={new Date(list.syncedAt).toISOString()}>
                    {new Date(list.syncedAt).toLocaleTimeString()}
                  </time>
                )}
              </li>
            </ul>
          </div>
        </header>

        <ul className="collage" aria-label="Modules">
          {tiles.map((tile) => (
            <li key={tile.n} className="panel collage-tile" aria-labelledby={`collage-${tile.n}`}>
              <div className="collage-head">
                <h2 id={`collage-${tile.n}`}>{tile.title}</h2>
                <span className="collage-group">{tile.group}</span>
              </div>
              <dl className="collage-facts">
                {tile.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd className={fact.mono ? 'mono' : undefined} title={typeof fact.value === 'string' ? fact.value : undefined}>
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="collage-note">{tile.note}</p>
              <a className="collage-open" href={tile.href}>
                Open {tile.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
