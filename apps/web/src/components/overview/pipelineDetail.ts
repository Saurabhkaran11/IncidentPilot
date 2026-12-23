/**
 * What the Overview pipeline says about one stage of one incident, read only
 * from that incident's recorded events. Stages 1 and 2 happen before the API
 * knows about a run, so they never have events; the panel says so.
 */

import type { IncidentEvent, IncidentListItem } from '../../types';
import { stageOfEvent } from '../pipeline/stages';

export interface StageFact {
  label: string;
  value: string;
}

export interface StageDetail {
  events: IncidentEvent[];
  startedAt: string | null;
  /** Last event of the stage; null while the stage is still running or waiting. */
  finishedAt: string | null;
  facts: StageFact[];
  errors: string[];
}

const words = (value: unknown) => String(value).replace(/_/g, ' ');

/**
 * An escalation belongs to the stage that raised it: the investigation when it
 * carries the investigation's operation id, otherwise the recovery.
 */
function stageOf(event: IncidentEvent, investigationOps: Set<unknown>): number {
  if (event.type === 'incident.needs_attention') return investigationOps.has(event.data.operation_id) ? 4 : 6;
  return stageOfEvent(event.type);
}

export function eventsByStage(events: IncidentEvent[]): Record<number, IncidentEvent[]> {
  const investigationOps = new Set(
    events.filter((event) => event.type === 'investigation.started').map((event) => event.data.operation_id),
  );
  const result: Record<number, IncidentEvent[]> = {};
  for (const event of events) {
    const stage = stageOf(event, investigationOps);
    (result[stage] ??= []).push(event);
  }
  return result;
}

function factsFor(stage: number, events: IncidentEvent[]): StageFact[] {
  const facts: StageFact[] = [];
  const last = (type: string) => [...events].reverse().find((event) => event.type === type)?.data;
  const add = (label: string, value: unknown) => {
    if (value !== undefined && value !== null && value !== '') facts.push({ label, value: String(value) });
  };

  if (stage === 3) {
    const detected = last('incident.detected');
    add('Failure', detected?.failure_kind !== undefined ? words(detected.failure_kind) : undefined);
    add('Failed requests', Array.isArray(detected?.request_ids) ? detected.request_ids.length : undefined);
    add('Detected by', detected?.source !== undefined ? words(detected.source) : undefined);
  } else if (stage === 4) {
    const started = last('investigation.started');
    const done = last('investigation.completed');
    add('Investigator', started?.agent_mode !== undefined ? words(started.agent_mode) : undefined);
    add('Assessment', done?.assessment !== undefined ? words(done.assessment) : undefined);
    add('Recommended action', done?.recommended_action !== undefined ? words(done.recommended_action) : undefined);
    add('Evidence tool calls', done?.tool_call_count);
  } else if (stage === 5) {
    const plan = last('plan.created');
    const decision = last('decision.recorded');
    if (plan?.from_version !== undefined && plan?.to_version !== undefined) {
      add('Rollback', `version ${plan.from_version} to ${plan.to_version}`);
    }
    add('Requests to replay', plan?.replay_request_count);
    add('Decision', decision?.decision !== undefined ? words(decision.decision) : undefined);
  } else if (stage === 6) {
    const applied = last('execution.reconciled');
    const replay = last('replay.started');
    const receipt = last('receipt.created');
    add('Alias moved to', applied?.applied_version !== undefined ? `version ${applied.applied_version}` : undefined);
    add('Requests replayed', replay?.request_count);
    const outcomes = new Map<string, number>();
    for (const event of events) {
      if (event.type === 'request.reconciled' && event.data.outcome !== undefined) {
        const key = words(event.data.outcome);
        outcomes.set(key, (outcomes.get(key) ?? 0) + 1);
      }
    }
    if (outcomes.size) add('Request outcomes', [...outcomes].map(([key, count]) => `${count} ${key}`).join(', '));
    add('Receipt', receipt?.outcome !== undefined ? words(receipt.outcome) : undefined);
  }
  return facts;
}

function errorsIn(events: IncidentEvent[]): string[] {
  const errors: string[] = [];
  for (const event of events) {
    if (event.type === 'plan.invalidated') {
      errors.push(`Plan invalidated: ${String(event.data.message ?? event.data.reason ?? 'no reason recorded')}`);
    } else if (event.type === 'incident.needs_attention') {
      const code = event.data.code ? ` (${String(event.data.code)})` : '';
      errors.push(`Escalated: ${String(event.data.reason ?? 'no reason recorded')}${code}`);
    }
  }
  return errors;
}

/** `finished` says whether the incident has moved past or stopped at this stage. */
export function stageDetail(events: IncidentEvent[] | undefined, stage: number, finished: boolean): StageDetail {
  const own = events ? (eventsByStage(events)[stage] ?? []) : [];
  return {
    events: own,
    startedAt: own[0]?.occurred_at ?? null,
    finishedAt: finished && own.length ? own[own.length - 1].occurred_at : null,
    facts: factsFor(stage, own),
    errors: errorsIn(own),
  };
}

/** The most recently updated incident: the run the pipeline follows. */
export function latestIncident(items: IncidentListItem[]): IncidentListItem | null {
  let latest: IncidentListItem | null = null;
  for (const item of items) {
    if (!latest || Date.parse(item.updated_at) > Date.parse(latest.updated_at)) latest = item;
  }
  return latest;
}
