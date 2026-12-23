import { Check, Cloud, FlaskConical, Lock, Minus } from 'lucide-react';
import { useCallback, useState } from 'react';

import type { Capabilities } from '../types';
import { SlideOver } from './SlideOver';

/**
 * What this deployment is and which guardrails hold, in one place. Two
 * honesty rules from the old banner still apply: fixture data never looks like
 * a live AWS run, and the rules-based investigator is never called a model.
 */
export type GuardrailGroup = 'Evidence' | 'Approval' | 'Change';

export interface Guardrail {
  id: string;
  group: GuardrailGroup;
  title: string;
  detail: string;
  /** Where the rule is enforced, in the API or the executor. */
  enforced: string;
}

const GUARDRAILS: Guardrail[] = [
  {
    id: 'GR-01',
    group: 'Evidence',
    title: 'Evidence is read-only',
    detail: 'The investigator gathers evidence through five read-only tools. It has no tool that can change anything.',
    enforced: 'The MCP evidence server registers only the five read tools; the investigator is given no other tool.',
  },
  {
    id: 'GR-02',
    group: 'Approval',
    title: 'A person approves every change',
    detail: 'Nothing is applied until someone approves the exact plan. Rejecting changes nothing.',
    enforced: 'Execution starts only from an approval recorded through the decisions route.',
  },
  {
    id: 'GR-03',
    group: 'Approval',
    title: 'Plans expire',
    detail: 'An undecided plan expires after 10 minutes, and an expired plan cannot be approved. A new investigation prepares a fresh one.',
    enforced: 'The API refuses a decision on an expired plan, and the executor checks expiry again before it starts.',
  },
  {
    id: 'GR-04',
    group: 'Approval',
    title: 'Approvals are checked, not trusted',
    detail:
      'An approval is refused if the plan changed, its fingerprint does not match, or the incident moved on since you looked.',
    enforced: 'The decision must carry the plan digest; the executor re-validates digest, expiry and incident state.',
  },
  {
    id: 'GR-05',
    group: 'Change',
    title: 'The change is one alias move',
    detail: 'The executor only moves the function alias to the known-good version, and only if the alias is still where the plan found it.',
    enforced: 'The executor compares the live alias revision with the one recorded in the plan before moving it.',
  },
  {
    id: 'GR-06',
    group: 'Change',
    title: 'Replay is bounded',
    detail: 'Only the request IDs listed in the approved plan are replayed, at most 10.',
    enforced: 'Plans list each request with its payload hash; a plan with more than 10 requests is refused.',
  },
  {
    id: 'GR-07',
    group: 'Change',
    title: 'Breaking the demo is CLI-only',
    detail: 'Fault injection has no API route or button. It runs from a terminal in the project folder.',
    enforced: 'No route or control in the console starts a fault.',
  },
];

const FEATURES: { key: keyof Capabilities['features']; label: string }[] = [
  { key: 'mcp_evidence', label: 'Evidence over MCP' },
  { key: 'alias_rollback', label: 'Alias rollback' },
  { key: 'bounded_replay', label: 'Bounded request replay' },
  { key: 'agentcore_runtime', label: 'AgentCore runtime' },
];

export function environmentLabel(capabilities: Capabilities | null): string {
  if (!capabilities) return 'Checking…';
  return capabilities.mode === 'aws_live' ? 'Live AWS' : 'Simulation';
}

export function EnvironmentControl({ capabilities, checking }: { capabilities: Capabilities | null; checking: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const live = capabilities?.mode === 'aws_live';
  const stub = capabilities?.agent_mode === 'stub';

  return (
    <>
      <button
        type="button"
        className={`env-pill${live ? ' live' : ''}`}
        onClick={() => setOpen(true)}
        disabled={!capabilities}
        aria-haspopup="dialog"
        aria-label={`Environment: ${environmentLabel(capabilities)}. Show environment and guardrails`}
      >
        <span className="env-dot" aria-hidden="true" />
        <span className="env-label">{checking ? 'Checking…' : environmentLabel(capabilities)}</span>
        {capabilities && <span className="env-sub">{live ? 'changes are real' : 'local fixtures'}</span>}
      </button>

      {capabilities && (
        <SlideOver
          open={open}
          onClose={close}
          title="Environment & guardrails"
          subtitle={live ? 'Live AWS account' : 'Simulation on this machine'}
        >
          <section className={`env-summary${live ? ' live' : ''}`}>
            <span className="env-summary-icon" aria-hidden="true">
              {live ? <Cloud size={18} /> : <FlaskConical size={18} />}
            </span>
            <div>
              <h3>{live ? 'Live AWS' : 'Simulation'}</h3>
              <p>
                {live
                  ? 'Approving a plan here moves a real Lambda alias and replays real requests.'
                  : 'Incidents run against recorded fixtures on this machine. Nothing here calls AWS.'}
              </p>
            </div>
          </section>

          <dl className="facts">
            <div>
              <dt>Investigator</dt>
              <dd>{stub ? 'Rules-based. Deterministic rules read the evidence; no language model is called.' : `Language model (${capabilities.agent_mode})`}</dd>
            </div>
            <div>
              <dt>Applications</dt>
              <dd>{capabilities.applications.map((app) => `${app.label} (${app.app_id})`).join(', ') || 'None registered'}</dd>
            </div>
            <div>
              <dt>Operator</dt>
              <dd>One shared operator. Every account in this browser sees the same incidents, and decisions are recorded under that operator.</dd>
            </div>
            <div>
              <dt>Changing environment</dt>
              <dd>The environment is fixed when the control API starts. Restart it in the other mode to switch.</dd>
            </div>
          </dl>

          <h3 className="drawer-section">Capabilities</h3>
          <ul className="feature-list">
            {FEATURES.map((feature) => {
              const on = capabilities.features[feature.key];
              return (
                <li key={feature.key} className={on ? 'on' : 'off'}>
                  {on ? <Check size={15} aria-hidden="true" /> : <Minus size={15} aria-hidden="true" />}
                  {feature.label}
                  <span>{on ? 'On' : 'Off'}</span>
                </li>
              );
            })}
          </ul>

          <h3 className="drawer-section">Guardrails</h3>
          <ul className="guardrails">
            {GUARDRAILS.map((rule) => (
              <li key={rule.title}>
                <Lock size={15} aria-hidden="true" />
                <div>
                  <b>
                    <span className="guard-id">{rule.id}</span> {rule.title}
                  </b>
                  <p>{rule.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </SlideOver>
      )}
    </>
  );
}

export { GUARDRAILS };
