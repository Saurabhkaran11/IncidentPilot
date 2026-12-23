import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';

import { GUARDRAILS, environmentLabel } from '../components/EnvironmentDrawer';
import {
  MAX_REPLAY_REQUESTS,
  PLAN_TTL_MINUTES,
  commandMetrics,
  formatSpan,
  percentile,
  timingOf,
} from '../components/pipeline/derive';
import { useEventLog } from '../hooks';
import type { IncidentListState } from '../hooks';
import { paths } from '../router';
import type { Capabilities } from '../types';

/*
 * The 3x3 collage inspector: every module of the console on one screen, each
 * tile a live summary of the same data its page shows, with a link into it.
 * Nothing here is a mock: a figure the API cannot supply reads "—".
 */

interface Fact {
  label: string;
  value: string;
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

function pct(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`;
}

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
  const dash = (value: number | null, render: (n: number) => string = String) => (loading && value === null ? '…' : value === null ? '—' : render(value));
  const stub = !capabilities || capabilities.agent_mode === 'stub';
  const capsLabel =
    metrics.capabilitiesOn === null || metrics.capabilitiesTotal === null ? '—' : `${metrics.capabilitiesOn}/${metrics.capabilitiesTotal}`;

  const tiles: Tile[] = [
    {
      n: 1,
      title: 'Overview',
      group: 'Workspace',
      href: paths.overview,
      facts: [
        { label: 'Incidents', value: dash(metrics.total) },
        { label: 'Awaiting approval', value: dash(metrics.awaiting) },
        { label: 'Median recovery', value: formatSpan(metrics.medianRecoveryMs) },
        { label: 'Execution success', value: pct(metrics.executionSuccess) },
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
        { label: 'p95 run time', value: formatSpan(derived.p95) },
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
        { label: 'Investigator', value: capabilities ? (stub ? 'Rules' : 'Model') : '…' },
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
        { label: 'Environment', value: environmentLabel(capabilities) },
        { label: 'Evidence over MCP', value: capabilities ? (capabilities.features.mcp_evidence ? 'On' : 'Off') : '…' },
        { label: 'AgentCore', value: capabilities ? (capabilities.features.agentcore_runtime ? 'On' : 'Off') : '…' },
      ],
      note: 'Sources are set when the control API starts; nothing is connected from the browser.',
    },
    {
      n: 7,
      title: 'Performance',
      group: 'Analytics',
      href: paths.performance,
      facts: [
        { label: 'Median recovery', value: formatSpan(metrics.medianRecoveryMs) },
        { label: 'Recovery success', value: pct(metrics.executionSuccess) },
        { label: 'Median approval wait', value: formatSpan(metrics.medianApprovalWaitMs) },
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
        { label: 'Last event', value: derived.lastAt === null ? '—' : new Date(derived.lastAt).toLocaleTimeString() },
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
        { label: 'API schema', value: capabilities ? `v${capabilities.schema_version}` : '…', mono: true },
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
            <ul className="glass-badges" aria-label="Context">
              <li className="glass-badge">
                <span>Environment</span> {environmentLabel(capabilities)}
              </li>
              <li className="glass-badge">
                <span>Capabilities</span> {capsLabel}
              </li>
              <li className="glass-badge">
                <span>Synced</span> {list.syncedAt ? new Date(list.syncedAt).toLocaleTimeString() : '…'}
              </li>
            </ul>
          </div>
        </header>

        <ul className="collage" aria-label="Modules">
          {tiles.map((tile) => (
            <li key={tile.n} className="glass collage-tile" aria-labelledby={`collage-${tile.n}`}>
              <div className="collage-head">
                <span className="collage-n" aria-hidden="true">
                  {tile.n}
                </span>
                <h2 id={`collage-${tile.n}`}>{tile.title}</h2>
                <span className="collage-group">{tile.group}</span>
              </div>
              <dl className="collage-facts">
                {tile.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd className={fact.mono ? 'mono' : undefined} title={fact.value}>
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="collage-note">{tile.note}</p>
              <a className="collage-open" href={tile.href}>
                Open {tile.title} <ArrowRight size={14} aria-hidden="true" style={{ verticalAlign: '-2px' }} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
