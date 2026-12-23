import { Check, ChevronDown, LogOut, Minus } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { useAuth } from '../auth';
import { TokenControl } from '../components/AppShell';
import { GUARDRAILS } from '../components/EnvironmentDrawer';
import type { GuardrailGroup } from '../components/EnvironmentDrawer';
import { MAX_REPLAY_REQUESTS, PLAN_TTL_MINUTES } from '../components/pipeline/derive';
import { stagesFor } from '../components/pipeline/stages';
import { Pending } from '../components/ui/DataState';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusPill } from '../components/ui/StatusPill';
import type { Capabilities } from '../types';

/*
 * Playbooks, Integrations and Settings. Each page describes what this build
 * actually has; none of them lists a feature that is not there.
 */

function Page({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="overview console-page" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <PageHeader title={title} intro={intro} />
        {children}
      </div>
    </main>
  );
}

function Status({ on, onLabel = 'Enabled', offLabel = 'Off' }: { on: boolean; onLabel?: string; offLabel?: string }) {
  return (
    <StatusPill tone={on ? 'recovered' : 'neutral'} icon={on ? Check : Minus}>
      {on ? onLabel : offLabel}
    </StatusPill>
  );
}

const STAGE_DETAIL = [
  'An operator opens a run for a registered application.',
  'The fault is introduced from a terminal. It has no button or API route.',
  'Requests fail against the broken version and an incident opens.',
  'Evidence is gathered with read-only tools and checked against rules.',
  'A bounded plan waits for a person. It expires if nobody decides.',
  'The alias moves back, checks run, the approved requests replay, and a receipt is written.',
];

const CONTRACT: { label: string; title: string; detail: string }[] = [
  { label: 'Starts when', title: 'Requests fail', detail: 'Requests to a registered application fail and an incident opens.' },
  { label: 'Changes', title: 'One alias move', detail: 'The function alias moves back to the known-good version. Nothing else.' },
  {
    label: `Needs (plan lives ${PLAN_TTL_MINUTES} min)`,
    title: 'A person’s approval',
    detail: `An operator approves the exact plan before it expires after ${PLAN_TTL_MINUTES} minutes.`,
  },
  {
    label: 'Leaves behind',
    title: 'A receipt',
    detail: `A receipt for every affected request, recovered or not, with at most ${MAX_REPLAY_REQUESTS} replayed.`,
  },
];

const GROUPS: ('All' | GuardrailGroup)[] = ['All', 'Evidence', 'Approval', 'Change'];

function GuardrailList() {
  const [group, setGroup] = useState<'All' | GuardrailGroup>('All');
  const shown = GUARDRAILS.filter((rule) => group === 'All' || rule.group === group);
  return (
    <section aria-labelledby="guardrails-heading">
      <h3 className="drawer-section" id="guardrails-heading">
        Guardrails
      </h3>
      <div className="guard-filter" role="group" aria-label="Filter guardrails">
        {GROUPS.map((name) => (
          <button key={name} type="button" aria-pressed={group === name} onClick={() => setGroup(name)}>
            {name}
            {name !== 'All' && ` (${GUARDRAILS.filter((rule) => rule.group === name).length})`}
          </button>
        ))}
      </div>
      <ul className="guard-list" aria-live="polite">
        {shown.map((rule) => (
          <li key={rule.id}>
            <details>
              <summary>
                <span className="guard-id">{rule.id}</span>
                <b>{rule.title}</b>
                <span className="guard-group">
                  {rule.group} <ChevronDown size={14} aria-hidden="true" style={{ verticalAlign: '-2px' }} />
                </span>
              </summary>
              <div className="guard-body">
                <p>{rule.detail}</p>
                <dl>
                  <dt>Enforced by</dt>
                  <dd>{rule.enforced}</dd>
                </dl>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Playbooks({ capabilities }: { capabilities: Capabilities | null }) {
  const stages = stagesFor(capabilities?.agent_mode);
  const enabled = Boolean(capabilities?.features.alias_rollback);
  return (
    <Page title="Playbooks" intro="What IncidentPilot does when an incident opens, and the limits it works within.">
      <section className="card playbook" aria-labelledby="playbook-alias">
        <header className="card-head">
          <div>
            <h2 id="playbook-alias">Roll back a Lambda alias</h2>
            <p className="card-note">
              Applies to {capabilities?.applications.map((app) => app.label).join(', ') || 'registered applications'}
            </p>
          </div>
          {capabilities ? <Status on={enabled} /> : <Pending />}
        </header>
        <h3 className="drawer-section">Contract</h3>
        <dl className="contract-list" aria-label="Playbook contract">
          {CONTRACT.map((term) => (
            <div key={term.label}>
              <dt>{term.label}</dt>
              <dd>
                <b>{term.title}</b>
                <p>{term.detail}</p>
              </dd>
            </div>
          ))}
        </dl>
        <h3 className="drawer-section">Stages</h3>
        <ol className="playbook-stages">
          {stages.map((stage, i) => (
            <li key={stage.key}>
              <span className="stage-n" aria-hidden="true">
                {stage.n}
              </span>
              <div>
                <b>{stage.label}</b>
                <p>{STAGE_DETAIL[i]}</p>
              </div>
            </li>
          ))}
        </ol>
        <GuardrailList />
      </section>
    </Page>
  );
}

const CAPABILITIES: { key: keyof Capabilities['features']; title: string; detail: string }[] = [
  { key: 'alias_rollback', title: 'AWS Lambda alias rollback', detail: 'Moves the function alias back to the known-good version after approval.' },
  { key: 'mcp_evidence', title: 'Evidence over MCP', detail: 'Logs, release diff, request summary and runbooks through five read-only tools.' },
  { key: 'bounded_replay', title: 'Bounded request replay', detail: `Replays only the requests listed in the approved plan, at most ${MAX_REPLAY_REQUESTS}.` },
  { key: 'agentcore_runtime', title: 'AgentCore runtime', detail: 'Runs the investigator on the hosted AWS agent runtime.' },
];

export function Integrations({ capabilities }: { capabilities: Capabilities | null }) {
  const live = capabilities?.mode === 'aws_live';
  const where = live ? 'Live AWS' : 'Simulated';
  const onCount = capabilities ? CAPABILITIES.filter((cap) => capabilities.features[cap.key]).length : 0;
  const rows: { name: string; purpose: ReactNode; access: string; status: ReactNode }[] = [
    {
      name: 'AWS Lambda',
      purpose: 'Reads the function configuration and versions; moves the alias when a plan is approved.',
      access: 'Read · change after approval',
      status: <Status on onLabel={where} />,
    },
    {
      name: 'CloudWatch Logs',
      purpose: 'Error excerpts from the failing requests.',
      access: 'Read-only',
      status: <Status on onLabel={where} />,
    },
    {
      name: 'Deployment manifest',
      purpose: 'Which configuration changed between versions.',
      access: 'Read-only',
      status: <Status on onLabel={where} />,
    },
    {
      name: 'Request inbox',
      purpose: 'Which requests failed, and the replay of the approved ones.',
      access: 'Read · replay after approval',
      status: <Status on onLabel={where} />,
    },
    {
      name: 'Runbooks',
      purpose: 'Guidance the investigation cites as evidence.',
      access: 'Read-only',
      status: <Status on onLabel={where} />,
    },
    {
      name: 'MCP evidence server',
      purpose: 'Serves the five read-only evidence tools to the investigator.',
      access: 'Read-only',
      status: <Status on={Boolean(capabilities?.features.mcp_evidence)} />,
    },
    {
      name: 'Investigator',
      // Until capabilities arrive the kind of investigator is unknown, so it is
      // never called a model: the rules-based investigator must not be.
      purpose: !capabilities ? (
        <Pending />
      ) : capabilities.agent_mode === 'stub' ? (
        'Rules-based. No language model is called.'
      ) : (
        `Language model (${capabilities.agent_mode}).`
      ),
      access: 'Evidence tools only',
      status: !capabilities ? <Pending /> : <Status on onLabel={capabilities.agent_mode === 'stub' ? 'Rules' : 'Model'} />,
    },
    {
      name: 'AgentCore runtime',
      purpose: 'Hosted agent runtime on AWS.',
      access: '—',
      status: <Status on={Boolean(capabilities?.features.agentcore_runtime)} />,
    },
  ];

  return (
    <Page title="Integrations" intro="Where evidence comes from, and the one place a change can be made.">
      <section className="card" aria-labelledby="capabilities-heading">
        <header className="card-head">
          <div>
            <h2 id="capabilities-heading">Capabilities</h2>
            <p className="card-note">Reported by the control API when it starts.</p>
          </div>
          <span className="panel-count">
            {capabilities ? (
              <>
                <b>{onCount}</b> of {CAPABILITIES.length} active
              </>
            ) : (
              <Pending />
            )}
          </span>
        </header>
        <ul className="panel-grid four">
          {CAPABILITIES.map((cap) => {
            const on = Boolean(capabilities?.features[cap.key]);
            return (
              <li key={cap.key} className="panel panel-card">
                <div className="panel-card-head">
                  <h3 id={`cap-${cap.key}`}>{cap.title}</h3>
                  {capabilities ? (
                    <Status on={on} onLabel={live ? 'On' : 'Simulated'} offLabel="Off" />
                  ) : (
                    <Pending />
                  )}
                </div>
                <p>{cap.detail}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card runs" aria-labelledby="integrations-heading">
        <header className="card-head">
          <h2 id="integrations-heading">Connected sources</h2>
          <p className="card-note">{live ? 'Live AWS account' : 'Simulation: every source answers from recorded fixtures'}</p>
        </header>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Integration</th>
                <th scope="col">Used for</th>
                <th scope="col">Access</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name}>
                  <td>
                    <b>{row.name}</b>
                  </td>
                  <td className="wrap">{row.purpose}</td>
                  <td>{row.access}</td>
                  <td>{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="page-foot">Sources are configured on the server that runs the control API.</p>
    </Page>
  );
}

const PERMISSIONS = ['See every incident and its evidence', 'Start demo runs', 'Approve and reject recovery plans', 'Start a new investigation'];

export function Settings({ capabilities }: { capabilities: Capabilities | null }) {
  const { account, signOut } = useAuth();
  if (!account) return null;
  return (
    <Page title="Settings" intro="Your profile, workspace and session in this browser.">
      <div className="settings-grid">
        <section className="card" aria-labelledby="profile-heading">
          <header className="card-head">
            <h2 id="profile-heading">Profile</h2>
          </header>
          <dl className="facts">
            <div>
              <dt>Name</dt>
              <dd>{account.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{account.email}</dd>
            </div>
            <div>
              <dt>Workspace</dt>
              <dd>{account.workspace}</dd>
            </div>
          </dl>
        </section>

        <section className="card" aria-labelledby="role-heading">
          <header className="card-head">
            <h2 id="role-heading">Role and permissions</h2>
            <StatusPill tone="recovered">Operator</StatusPill>
          </header>
          <ul className="feature-list">
            {PERMISSIONS.map((permission) => (
              <li key={permission} className="on">
                <Check size={15} aria-hidden="true" />
                {permission}
              </li>
            ))}
          </ul>
          <p className="card-note spaced">
            Every account has the Operator role. Decisions are recorded under one shared operator account.
          </p>
        </section>

        <section className="card" aria-labelledby="session-heading">
          <header className="card-head">
            <h2 id="session-heading">Session</h2>
          </header>
          <p className="card-note">
            Accounts are kept in this browser only. Clearing site data removes them; nothing is sent to a server.
          </p>
          {capabilities?.mode === 'aws_live' && (
            <div className="spaced">
              <p className="card-note">Live mode needs the operator token the control API printed at startup. It is held in memory for this tab.</p>
              <TokenControl />
            </div>
          )}
          <button type="button" className="button spaced" onClick={signOut}>
            <LogOut size={15} aria-hidden="true" />
            Sign out
          </button>
        </section>

        <section className="card" aria-labelledby="environment-heading">
          <header className="card-head">
            <h2 id="environment-heading">Environment</h2>
          </header>
          <div className="setting-row">
            <div>
              <b id="env-lock-label">Environment lock</b>
              <span className="setting-detail">
                Set when the control API starts. Restart it in the other mode to switch.
              </span>
            </div>
            <Status on onLabel={capabilities?.mode === 'aws_live' ? 'Live AWS' : 'Simulation'} />
          </div>
          <div className="setting-row">
            <div>
              <b id="schema-label">Request schema</b>
              <span className="setting-detail">
                The API validates every request against schema <code>v{capabilities?.schema_version ?? '…'}</code> and rejects anything
                that does not match.
              </span>
            </div>
            <Status on onLabel="Always on" />
          </div>
        </section>

        <section className="card" aria-labelledby="access-heading">
          <header className="card-head">
            <h2 id="access-heading">Team access, keys and notifications</h2>
            <StatusPill>Coming soon</StatusPill>
          </header>
          <div className="setting-row">
            <div>
              <b>Roles per person (RBAC)</b>
              <span className="setting-detail">Give each person their own role, such as viewer, operator or approver.</span>
            </div>
          </div>
          <div className="setting-row">
            <div>
              <b>API keys</b>
              <span className="setting-detail">
                Keys for scripts and CI. Until then, live mode uses the 30-minute operator token the API prints at startup.
              </span>
            </div>
          </div>
          <div className="setting-row">
            <div>
              <b>Notification webhooks</b>
              <span className="setting-detail">Send incident events to Slack or any URL. Until then, the console checks for new events every few seconds.</span>
            </div>
          </div>
        </section>
      </div>
    </Page>
  );
}
