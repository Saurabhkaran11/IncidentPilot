import { ClipboardList, Radar, Rocket, ScanSearch, SearchCode, ShieldCheck, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMemo } from 'react';

import { median } from '../components/pipeline/derive';
import type { IncidentListState } from '../hooks';
import { useEventLog } from '../hooks';
import { Pending, Unavailable } from '../components/ui/DataState';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusPill } from '../components/ui/StatusPill';
import type { Capabilities, IncidentEvent, IncidentState } from '../types';

const MCP_TOOLS = [
  'get_incident_context',
  'get_error_evidence',
  'get_release_diff',
  'get_pending_request_summary',
  'get_runbook',
];

interface Agent {
  key: string;
  icon: LucideIcon;
  name: string;
  component: string;
  role: string;
  /** States in which this agent is doing work right now. */
  busyIn: IncidentState[];
  /** States in which this agent has finished and a person must act. */
  waitingIn?: IncidentState[];
  tools: string[];
  permissions: string;
  /** A null value is not available yet; `reason` says why. */
  stats: { label: string; value: string | null; reason?: string }[];
}

function count(events: IncidentEvent[], type: string): number {
  return events.filter((event) => event.type === type).length;
}

/**
 * The components that do the work today, presented by role. Figures come
 * from the event logs; a role with no component says so.
 */
export function Agents({ capabilities, list }: { capabilities: Capabilities | null; list: IncidentListState }) {
  const log = useEventLog(list.items);
  const all = useMemo(() => Object.values(log.byIncident).flat(), [log.byIncident]);
  const stub = !capabilities || capabilities.agent_mode === 'stub';
  const busy = new Set(list.items.map((item) => item.state));

  const agents: Agent[] = useMemo(() => {
    const investigations = all.filter((event) => event.type === 'investigation.completed');
    const durations = investigations.map((event) => event.data.duration_ms).filter((v): v is number => typeof v === 'number');
    const toolCalls = investigations.reduce((sum, event) => sum + (typeof event.data.tool_call_count === 'number' ? event.data.tool_call_count : 0), 0);
    const supported = investigations.filter((event) => event.data.assessment === 'supported').length;
    const receipts = all.filter((event) => event.type === 'receipt.created');
    const recovered = receipts.filter((event) => event.data.outcome === 'recovered').length;
    const replayed = all.filter((event) => event.type === 'request.reconciled');

    return [
      {
        key: 'detection',
        icon: Radar,
        name: 'Detection',
        component: 'Request dispatcher',
        role: 'Watches request outcomes and opens an incident when requests to an application fail.',
        busyIn: ['detected'],
        tools: ['Request inbox'],
        permissions: 'Opens incidents. Cannot change the application.',
        stats: [
          { label: 'Incidents opened', value: String(list.items.length) },
          { label: 'Detections recorded', value: String(count(all, 'incident.detected')) },
        ],
      },
      {
        key: 'investigation',
        icon: SearchCode,
        name: 'Investigation',
        component: stub ? 'Investigator, rules-based' : `Investigator (${capabilities?.agent_mode})`,
        role: 'Collects evidence through the MCP server and weighs each hypothesis against it.',
        busyIn: ['investigating'],
        tools: MCP_TOOLS,
        permissions: 'Read-only. Every tool is a read.',
        stats: [
          { label: 'Investigations', value: String(investigations.length) },
          { label: 'Median duration', value: durations.length ? `${median(durations)} ms` : null, reason: 'no investigations yet' },
          { label: 'Tool calls', value: String(toolCalls) },
        ],
      },
      {
        key: 'root-cause',
        icon: ScanSearch,
        name: 'Root cause',
        component: 'Part of the investigator',
        role: 'Writes the diagnosis: the supported hypothesis, the evidence it cites and what is still unknown.',
        busyIn: ['investigating'],
        tools: ['Evidence records'],
        permissions: 'Read-only.',
        stats: [
          { label: 'Diagnoses', value: String(investigations.length) },
          { label: 'Supported by evidence', value: String(supported) },
        ],
      },
      {
        key: 'planning',
        icon: ClipboardList,
        name: 'Planning',
        component: 'Planner',
        role: 'Turns a supported diagnosis into a recovery plan with a known-good version and a replay list.',
        busyIn: [],
        waitingIn: ['awaiting_approval'],
        tools: ['Deployment manifest', 'Runbooks'],
        permissions: 'Writes a plan. The plan expires after 10 minutes and needs a person to approve it.',
        stats: [
          { label: 'Plans written', value: String(count(all, 'plan.created')) },
          { label: 'Waiting for a person', value: String(list.items.filter((i) => i.state === 'awaiting_approval').length) },
        ],
      },
      {
        key: 'execution',
        icon: Rocket,
        name: 'Execution',
        component: 'Executor (worker)',
        role: 'Applies an approved plan: one alias move, checked against the revision the plan saw.',
        busyIn: ['applying', 'replaying'],
        tools: ['AWS Lambda alias'],
        permissions: 'One alias move per approved plan. Refused if the alias revision has changed.',
        stats: [
          { label: 'Plans executed', value: String(count(all, 'execution.started')) },
          { label: 'Requests replayed', value: String(replayed.length) },
        ],
      },
      {
        key: 'verification',
        icon: ShieldCheck,
        name: 'Verification',
        component: 'Verifier (worker)',
        role: 'Checks the alias version and a canary result after the change, then writes the receipt.',
        busyIn: ['verifying'],
        tools: ['Alias version check', 'Canary invocation', 'Result hash check'],
        permissions: 'Read-only checks; writes the receipt.',
        stats: [
          { label: 'Receipts', value: String(receipts.length) },
          { label: 'Recovered', value: String(recovered) },
        ],
      },
    ];
  }, [all, capabilities?.agent_mode, list.items, stub]);

  const chain = agents.filter((agent) => agent.key !== 'root-cause');

  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <PageHeader
          title="AI agents"
          intro={
            <>
              The parts of IncidentPilot that detect, investigate, plan, execute and verify. Counts come from the recorded
              events.{' '}
              {stub
                ? 'The investigator runs rules here: no language model is called, so there are no tokens or costs to report.'
                : 'Token use and cost are not metered by the control API yet.'}
            </>
          }
        />

        <section className="card handoff" aria-labelledby="handoff-heading">
          <header className="card-head">
            <h2 id="handoff-heading">Handoffs</h2>
            <p className="card-note">Blue: working on an incident now. Amber: finished, waiting on a person.</p>
          </header>
          <ol className="handoff-track">
            {chain.map((agent, i) => {
              const working = agent.busyIn.some((state) => busy.has(state));
              const waiting = agent.waitingIn?.some((state) => busy.has(state)) ?? false;
              return (
                <li key={agent.key} className={working ? 'working' : waiting ? 'waiting' : undefined}>
                  <span className="handoff-node">
                    <agent.icon size={15} aria-hidden="true" />
                    {agent.name}
                    {working && <span className="visually-hidden"> (working now)</span>}
                    {waiting && <span className="visually-hidden"> (waiting on a person)</span>}
                  </span>
                  {i < chain.length - 1 && <span className="handoff-edge" aria-hidden="true" />}
                </li>
              );
            })}
          </ol>
        </section>

        {log.error && (
          <p className="card-note" role="status">
            Event logs could not be loaded ({log.error.message}); counts may be incomplete.
          </p>
        )}

        <ul className="agent-grid" aria-busy={log.loading || undefined}>
          {agents.map((agent) => {
            const working = agent.busyIn.some((state) => busy.has(state));
            const waiting = agent.waitingIn?.some((state) => busy.has(state)) ?? false;
            return (
              <li key={agent.key} className="card agent">
                <header className="agent-head">
                  <span className="agent-icon" aria-hidden="true">
                    <agent.icon size={18} />
                  </span>
                  <div>
                    <h2>{agent.name}</h2>
                    <p className="card-note">{agent.component}</p>
                  </div>
                  <StatusPill tone={working ? 'progress' : waiting ? 'awaiting' : 'neutral'}>
                    {working ? 'Working' : waiting ? 'Waiting on a person' : 'Idle'}
                  </StatusPill>
                </header>
                <p className="agent-role">{agent.role}</p>
                {agent.stats.length > 0 && (
                  <dl className="agent-stats">
                    {agent.stats.map((stat) => (
                      <div key={stat.label}>
                        <dt>{stat.label}</dt>
                        <dd>{log.loading ? <Pending /> : stat.value === null ? <Unavailable reason={stat.reason} /> : stat.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {agent.tools.length > 0 && (
                  <p className="agent-tools">
                    <Wrench size={14} aria-hidden="true" />
                    <span className="visually-hidden">Tools: </span>
                    {agent.tools.map((tool) => (
                      <code key={tool}>{tool}</code>
                    ))}
                  </p>
                )}
                <p className="agent-perm">
                  <ShieldCheck size={14} aria-hidden="true" />
                  {agent.permissions}
                </p>
              </li>
            );
          })}
        </ul>
        <p className="page-foot">
          Model: {stub ? 'none (rules-based investigator)' : capabilities?.agent_mode}. Investigation durations are the
          ones the investigator reports, in milliseconds.
        </p>
      </div>
    </main>
  );
}
