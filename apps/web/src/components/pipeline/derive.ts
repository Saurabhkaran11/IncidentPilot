/**
 * Figures computed from incidents and their event logs. Nothing here is
 * estimated: a figure with no data behind it comes back as null and the
 * page says so.
 */

import type { Capabilities, IncidentEvent, IncidentListItem } from '../../types';

export const FAILED_RECOVERY_STATES = new Set(['needs_attention', 'service_restored_pending_requests']);

function at(event: IncidentEvent | undefined): number | null {
  return event ? Date.parse(event.occurred_at) : null;
}

function first(events: IncidentEvent[], type: string) {
  return events.find((event) => event.type === type);
}

export type Period = 'all' | '24h' | '7d' | '30d';

export interface PeriodOption {
  key: Period;
  label: string;
  /** Reads after "Updated": "Updated in the last 7 days". Null for all time. */
  phrase: string | null;
  ms: number | null;
}

export const PERIODS: ReadonlyArray<PeriodOption> = [
  { key: 'all', label: 'All time', phrase: null, ms: null },
  { key: '24h', label: 'Last 24 hours', phrase: 'in the last 24 hours', ms: 24 * 3_600_000 },
  { key: '7d', label: 'Last 7 days', phrase: 'in the last 7 days', ms: 7 * 86_400_000 },
  { key: '30d', label: 'Last 30 days', phrase: 'in the last 30 days', ms: 30 * 86_400_000 },
];

/**
 * Incidents last updated inside the period. The list API carries no creation
 * time, so this is by last update: the same basis the Performance page uses.
 */
export function withinPeriod(items: IncidentListItem[], period: Period, now: number): IncidentListItem[] {
  const span = PERIODS.find((option) => option.key === period)?.ms ?? null;
  if (span === null) return items;
  return items.filter((item) => now - Date.parse(item.updated_at) <= span);
}

/**
 * Incidents last updated in the window just before the chosen one, of the
 * same length, for "vs previous 7 days". Null for all time: there is no
 * earlier window to compare with.
 */
export function previousPeriod(items: IncidentListItem[], period: Period, now: number): IncidentListItem[] | null {
  const span = PERIODS.find((option) => option.key === period)?.ms ?? null;
  if (span === null) return null;
  return items.filter((item) => {
    const age = now - Date.parse(item.updated_at);
    return age > span && age <= 2 * span;
  });
}

/** Incidents updated in each of `count` equal slices of the period, oldest first. */
export function activityBuckets(items: IncidentListItem[], period: Period, now: number, count = 12): number[] {
  if (items.length === 0) return [];
  const times = items.map((item) => Date.parse(item.updated_at));
  const span = PERIODS.find((option) => option.key === period)?.ms ?? Math.max(1, now - Math.min(...times));
  const start = now - span;
  const buckets = new Array<number>(count).fill(0);
  for (const time of times) {
    const index = Math.min(count - 1, Math.max(0, Math.floor(((time - start) / span) * count)));
    buckets[index] += 1;
  }
  return buckets;
}

/** Relative change from `previous` to `current`; null when it cannot be computed honestly. */
export function change(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}

export function mean(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Timing of one incident's run, from its own events. */
/** Nearest-rank percentile (p in 0..100); null for an empty list. */
export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

/** Plan lifetime and replay cap, as set in packages/domain/plan.py. */
export const PLAN_TTL_MINUTES = 10;
export const MAX_REPLAY_REQUESTS = 10;

export interface RunTiming {
  startedAt: number | null;
  lastAt: number | null;
  /** First event to the last one. */
  durationMs: number | null;
  /** First event to the receipt, for incidents that reached one. */
  recoveryMs: number | null;
  /** Plan ready to execution start: how long the plan waited for a person. */
  approvalWaitMs: number | null;
  investigationMs: number | null;
  toolCalls: number | null;
}

export function timingOf(events: IncidentEvent[] | undefined): RunTiming {
  if (!events || events.length === 0) {
    return { startedAt: null, lastAt: null, durationMs: null, recoveryMs: null, approvalWaitMs: null, investigationMs: null, toolCalls: null };
  }
  const startedAt = at(events[0]);
  const lastAt = at(events[events.length - 1]);
  const receipt = at(first(events, 'receipt.created'));
  const plan = at(first(events, 'plan.created'));
  const execution = at(first(events, 'execution.started'));
  const investigation = first(events, 'investigation.completed');
  return {
    startedAt,
    lastAt,
    durationMs: startedAt !== null && lastAt !== null ? lastAt - startedAt : null,
    recoveryMs: startedAt !== null && receipt !== null ? receipt - startedAt : null,
    approvalWaitMs: plan !== null && execution !== null ? execution - plan : null,
    investigationMs: typeof investigation?.data.duration_ms === 'number' ? investigation.data.duration_ms : null,
    toolCalls: typeof investigation?.data.tool_call_count === 'number' ? investigation.data.tool_call_count : null,
  };
}

export interface CommandMetrics {
  total: number;
  recovered: number;
  awaiting: number;
  failedRecoveries: number;
  rejected: number;
  executions: number;
  /** Recovered over executions started; null with no execution yet. */
  executionSuccess: number | null;
  medianRecoveryMs: number | null;
  /** Mean time to recovery (MTTR): first event to receipt, averaged. */
  meanRecoveryMs: number | null;
  medianApprovalWaitMs: number | null;
  /** Number of incidents the timing figures are based on. */
  timedRecoveries: number;
  /** Recovery times, oldest recovery first, for the trend line. */
  recoveryTrend: number[];
  /** Approval waits, oldest approval first, for the trend line. */
  waitTrend: number[];
  activePlaybooks: number | null;
  capabilitiesOn: number | null;
  capabilitiesTotal: number | null;
}

export function commandMetrics(
  items: IncidentListItem[],
  byIncident: Record<string, IncidentEvent[]>,
  capabilities: Capabilities | null,
): CommandMetrics {
  const recovered = items.filter((item) => item.state === 'recovered').length;
  const recoveries: number[] = [];
  const waits: number[] = [];
  const recoveryPoints: [number, number][] = [];
  const waitPoints: [number, number][] = [];
  let executions = 0;
  for (const item of items) {
    const events = byIncident[item.incident_id];
    if (!events) continue;
    const started = first(events, 'execution.started');
    if (started) executions += 1;
    const timing = timingOf(events);
    if (timing.recoveryMs !== null) {
      recoveries.push(timing.recoveryMs);
      recoveryPoints.push([(timing.startedAt ?? 0) + timing.recoveryMs, timing.recoveryMs]);
    }
    if (timing.approvalWaitMs !== null) {
      waits.push(timing.approvalWaitMs);
      waitPoints.push([at(started) ?? 0, timing.approvalWaitMs]);
    }
  }
  const ordered = (points: [number, number][]) => points.sort((a, b) => a[0] - b[0]).map(([, value]) => value);
  const features = capabilities ? Object.values(capabilities.features) : null;
  return {
    total: items.length,
    recovered,
    awaiting: items.filter((item) => item.state === 'awaiting_approval').length,
    failedRecoveries: items.filter((item) => FAILED_RECOVERY_STATES.has(item.state)).length,
    rejected: items.filter((item) => item.state === 'rejected').length,
    executions,
    executionSuccess: executions ? recovered / executions : null,
    medianRecoveryMs: median(recoveries),
    meanRecoveryMs: mean(recoveries),
    medianApprovalWaitMs: median(waits),
    timedRecoveries: recoveries.length,
    recoveryTrend: ordered(recoveryPoints),
    waitTrend: ordered(waitPoints),
    activePlaybooks: capabilities ? (capabilities.features.alias_rollback ? 1 : 0) : null,
    capabilitiesOn: features ? features.filter(Boolean).length : null,
    capabilitiesTotal: features ? features.length : null,
  };
}

/** "4m 12s", "2h 05m", "1d 3h"; under a second reads "<1s". */
export function formatSpan(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 1000) return '<1s';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, '0')}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export interface FeedEntry {
  incidentId: string;
  appId: string;
  event: IncidentEvent;
}

/** The newest events across every incident. */
export function activityFeed(items: IncidentListItem[], byIncident: Record<string, IncidentEvent[]>, limit = 12): FeedEntry[] {
  const entries: FeedEntry[] = [];
  for (const item of items) {
    for (const event of byIncident[item.incident_id] ?? []) {
      entries.push({ incidentId: item.incident_id, appId: item.app_id, event });
    }
  }
  entries.sort((a, b) => Date.parse(b.event.occurred_at) - Date.parse(a.event.occurred_at) || b.event.sequence - a.event.sequence);
  return entries.slice(0, limit);
}
