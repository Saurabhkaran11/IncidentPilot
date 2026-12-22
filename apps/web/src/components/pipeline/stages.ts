/**
 * The recovery pipeline as six stages, and where each incident sits in it.
 *
 * Stages 1-3 happen before an incident exists (a demo run, the fault, the
 * failing requests), so the API cannot report them; the console shows the
 * walkthrough's own progress for those. Stages 4-6 come straight from the
 * incident's state.
 */

import type { IncidentState } from '../../types';

export type StageKey = 'run' | 'fault' | 'burst' | 'investigate' | 'approve' | 'recover';

export interface Stage {
  key: StageKey;
  n: number;
  label: string;
  short: string;
}

export function stagesFor(agentMode: string | undefined): Stage[] {
  return [
    { key: 'run', n: 1, label: 'Create run', short: 'Run' },
    { key: 'fault', n: 2, label: 'Fault injection', short: 'Fault' },
    { key: 'burst', n: 3, label: 'Request burst (3×)', short: 'Requests' },
    {
      key: 'investigate',
      n: 4,
      label: agentMode && agentMode !== 'stub' ? 'Agent investigation' : 'Rules investigation',
      short: 'Investigate',
    },
    { key: 'approve', n: 5, label: 'Plan ready / approval', short: 'Approve' },
    { key: 'recover', n: 6, label: 'Verified recovery', short: 'Recover' },
  ];
}

/** done: passed. active: working now. waiting: paused on a person. halted: stopped. */
export type StepStatus = 'done' | 'active' | 'queued' | 'waiting' | 'halted' | 'partial' | 'upcoming';

export interface Progress {
  /** 4, 5 or 6: the stage the incident is at now. */
  stage: number;
  status: Exclude<StepStatus, 'upcoming'>;
}

const PROGRESS: Record<IncidentState, Progress> = {
  detected: { stage: 4, status: 'queued' },
  investigating: { stage: 4, status: 'active' },
  needs_information: { stage: 4, status: 'halted' },
  awaiting_approval: { stage: 5, status: 'waiting' },
  rejected: { stage: 5, status: 'halted' },
  applying: { stage: 6, status: 'active' },
  verifying: { stage: 6, status: 'active' },
  replaying: { stage: 6, status: 'active' },
  recovered: { stage: 6, status: 'done' },
  service_restored_pending_requests: { stage: 6, status: 'partial' },
  needs_attention: { stage: 6, status: 'halted' },
};

export function progressOf(state: IncidentState): Progress {
  return PROGRESS[state];
}

/** The status of each of the six stages for one incident. */
export function stepsFor(state: IncidentState): StepStatus[] {
  const { stage, status } = progressOf(state);
  return [1, 2, 3, 4, 5, 6].map((n) => (n < stage ? 'done' : n === stage ? status : 'upcoming'));
}

export const STATUS_WORD: Record<StepStatus, string> = {
  done: 'done',
  active: 'running',
  queued: 'queued',
  waiting: 'waiting for a decision',
  halted: 'stopped',
  partial: 'partly done',
  upcoming: 'not reached',
};

/** Which stage an event belongs to, for the run log. */
export function stageOfEvent(type: string): number {
  if (type === 'incident.detected') return 3;
  if (type.startsWith('investigation.')) return 4;
  if (type.startsWith('plan.') || type === 'decision.recorded') return 5;
  return 6;
}
