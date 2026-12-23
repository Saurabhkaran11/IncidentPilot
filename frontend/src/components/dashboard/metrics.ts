/**
 * Everything the overview shows is worked out here from the incident list,
 * the only data the API offers for it: state, application, failed-request
 * count and the time of the last update. Nothing is sampled or invented.
 */

import { STATE_META } from '../../format';
import type { IncidentListItem, IncidentState } from '../../types';
import { ACTIVE_STATES } from '../../types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type RangeKey = '24h' | '7d' | '30d' | 'all';

export const RANGES: { key: RangeKey; label: string; previous: string; ms: number | null }[] = [
  { key: '24h', label: 'Last 24 hours', previous: 'the 24 hours before', ms: DAY },
  { key: '7d', label: 'Last 7 days', previous: 'the 7 days before', ms: 7 * DAY },
  { key: '30d', label: 'Last 30 days', previous: 'the 30 days before', ms: 30 * DAY },
  { key: 'all', label: 'All time', previous: '', ms: null },
];

export function rangeOf(key: RangeKey) {
  return RANGES.find((range) => range.key === key) ?? RANGES[2];
}

/** How the eleven incident states roll up for a person scanning the page. */
export type GroupKey = 'decision' | 'attention' | 'active' | 'recovered' | 'rejected';

export const GROUPS: { key: GroupKey; label: string; states: IncidentState[] }[] = [
  { key: 'decision', label: 'Awaiting approval', states: ['awaiting_approval'] },
  {
    key: 'attention',
    label: 'Needs attention',
    states: ['needs_attention', 'needs_information', 'service_restored_pending_requests'],
  },
  { key: 'active', label: 'In progress', states: [...ACTIVE_STATES] },
  { key: 'recovered', label: 'Recovered', states: ['recovered'] },
  { key: 'rejected', label: 'Rejected', states: ['rejected'] },
];

export function groupOf(state: IncidentState): GroupKey {
  return GROUPS.find((group) => group.states.includes(state))?.key ?? 'active';
}

/** The chart folds the five groups into three series, so it stays readable. */
export type SeriesKey = 'recovered' | 'open' | 'stopped';

export const SERIES: { key: SeriesKey; label: string; groups: GroupKey[] }[] = [
  { key: 'recovered', label: 'Recovered', groups: ['recovered'] },
  { key: 'open', label: 'Open', groups: ['decision', 'active'] },
  { key: 'stopped', label: 'Stopped', groups: ['attention', 'rejected'] },
];

function seriesOf(state: IncidentState): SeriesKey {
  const group = groupOf(state);
  return SERIES.find((series) => series.groups.includes(group))?.key ?? 'open';
}

const FINISHED: ReadonlySet<GroupKey> = new Set<GroupKey>(['recovered', 'rejected', 'attention']);

function time(item: IncidentListItem): number {
  return new Date(item.updated_at).getTime();
}

export interface Filters {
  range: RangeKey;
  app: string;
  group: GroupKey | 'all';
}

function matches(item: IncidentListItem, filters: Filters): boolean {
  if (filters.app !== 'all' && item.app_id !== filters.app) return false;
  if (filters.group !== 'all' && groupOf(item.state) !== filters.group) return false;
  return true;
}

/** Items in the chosen period, and in the period of the same length before it. */
export function scope(items: IncidentListItem[], filters: Filters, now: number) {
  const { ms } = rangeOf(filters.range);
  const filtered = items.filter((item) => matches(item, filters));
  if (ms === null) return { current: filtered, previous: null };
  return {
    current: filtered.filter((item) => time(item) > now - ms),
    previous: filtered.filter((item) => time(item) > now - 2 * ms && time(item) <= now - ms),
  };
}

/* ------------------------------------------------------------- the chart */

export interface Bucket {
  key: string;
  /** Axis label, e.g. "Dec 21" or "14:00". */
  label: string;
  /** Tooltip heading, e.g. "Mon, Dec 21". */
  full: string;
  recovered: number;
  open: number;
  stopped: number;
  failed: number;
  total: number;
  /** The highest non-empty series, which gets the rounded cap. */
  top: SeriesKey | null;
}

const HOUR_LABEL = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
const DAY_LABEL = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const DAY_FULL = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export function buildBuckets(items: IncidentListItem[], rangeKey: RangeKey, now: number): Bucket[] {
  const starts: number[] = [];
  let unit: 'hour' | 'day' | 'week' = 'day';

  if (rangeKey === '24h') {
    unit = 'hour';
    const hour = new Date(now);
    hour.setMinutes(0, 0, 0);
    for (let i = 23; i >= 0; i -= 1) starts.push(hour.getTime() - i * HOUR);
  } else {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    let days = rangeKey === '7d' ? 7 : 30;
    if (rangeKey === 'all') {
      const earliest = Math.min(...items.map(time), now);
      days = Math.max(7, Math.ceil((today.getTime() - earliest) / DAY) + 1);
    }
    const step = days > 60 ? 7 : 1;
    if (step === 7) unit = 'week';
    const count = Math.ceil((days - 1) / step) + 1;
    for (let i = count - 1; i >= 0; i -= 1) {
      const day = new Date(today);
      day.setDate(day.getDate() - i * step);
      starts.push(day.getTime());
    }
  }

  const buckets: Bucket[] = starts.map((start) => {
    const date = new Date(start);
    const label = unit === 'hour' ? HOUR_LABEL.format(date) : DAY_LABEL.format(date);
    const full = unit === 'hour' ? `${DAY_LABEL.format(date)}, ${label}` : unit === 'week' ? `Week of ${DAY_LABEL.format(date)}` : DAY_FULL.format(date);
    return { key: String(start), label, full, recovered: 0, open: 0, stopped: 0, failed: 0, total: 0, top: null };
  });

  for (const item of items) {
    const at = time(item);
    let index = starts.findIndex((start, i) => at >= start && (i === starts.length - 1 || at < starts[i + 1]));
    if (index === -1) index = at < starts[0] ? 0 : starts.length - 1;
    const bucket = buckets[index];
    bucket[seriesOf(item.state)] += 1;
    bucket.failed += item.failed_requests;
    bucket.total += 1;
  }

  for (const bucket of buckets) {
    bucket.top = [...SERIES].reverse().find((series) => bucket[series.key] > 0)?.key ?? null;
  }
  return buckets;
}

/* -------------------------------------------------------------- the KPIs */

export type Trend = 'up' | 'down' | 'flat';

export interface Delta {
  /** Short text inside the pill, e.g. "+50%" or "+2 pts". */
  text: string;
  /** Full sentence for screen readers and the tooltip. */
  description: string;
  trend: Trend;
  /** Whether the change is good news, bad news or neither. */
  sentiment: 'good' | 'bad' | 'neutral';
}

export interface Kpi {
  key: string;
  label: string;
  value: number;
  suffix?: string;
  hint: string;
  delta: Delta | null;
  highlight?: 'amber' | 'coral';
}

function countDelta(current: number, previous: number, previousLabel: string, upIsBad: boolean): Delta {
  if (current === previous) {
    return { text: 'No change', description: `Same as ${previousLabel}`, trend: 'flat', sentiment: 'neutral' };
  }
  const trend: Trend = current > previous ? 'up' : 'down';
  const sentiment = (trend === 'up') === upIsBad ? 'bad' : 'good';
  const diff = current - previous;
  if (previous === 0) {
    return { text: `+${diff} new`, description: `${diff} more than ${previousLabel}, which had none`, trend, sentiment };
  }
  const percent = Math.round((Math.abs(diff) / previous) * 1000) / 10;
  return {
    text: `${diff > 0 ? '+' : '−'}${percent}%`,
    description: `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than ${previousLabel} (${previous})`,
    trend,
    sentiment,
  };
}

function rate(items: IncidentListItem[]): { value: number; finished: number; recovered: number } | null {
  const finished = items.filter((item) => FINISHED.has(groupOf(item.state)));
  if (finished.length === 0) return null;
  const recovered = finished.filter((item) => item.state === 'recovered').length;
  return { value: Math.round((recovered / finished.length) * 100), finished: finished.length, recovered };
}

const sum = (items: IncidentListItem[]) => items.reduce((total, item) => total + item.failed_requests, 0);
const countGroup = (items: IncidentListItem[], key: GroupKey) => items.filter((item) => groupOf(item.state) === key).length;

export function computeKpis(
  current: IncidentListItem[],
  previous: IncidentListItem[] | null,
  waitingNow: number,
  rangeKey: RangeKey,
): Kpi[] {
  const previousLabel = rangeOf(rangeKey).previous;
  const delta = (now: number, before: number, upIsBad: boolean) =>
    previous === null ? null : countDelta(now, before, previousLabel, upIsBad);

  const currentRate = rate(current);
  const previousRate = previous ? rate(previous) : null;
  let rateDelta: Delta | null = null;
  if (currentRate && previousRate) {
    const points = currentRate.value - previousRate.value;
    rateDelta =
      points === 0
        ? { text: 'No change', description: `Same as ${previousLabel}`, trend: 'flat', sentiment: 'neutral' }
        : {
            text: `${points > 0 ? '+' : '−'}${Math.abs(points)} pts`,
            description: `${Math.abs(points)} percentage points ${points > 0 ? 'higher' : 'lower'} than ${previousLabel}`,
            trend: points > 0 ? 'up' : 'down',
            sentiment: points > 0 ? 'good' : 'bad',
          };
  }

  const attention = countGroup(current, 'attention');
  const failed = sum(current);

  return [
    {
      key: 'waiting',
      label: 'Waiting for you',
      value: waitingNow,
      hint: waitingNow === 1 ? 'Plan ready to review' : 'Plans ready to review',
      delta: null,
      highlight: waitingNow > 0 ? 'amber' : undefined,
    },
    {
      key: 'incidents',
      label: 'Incidents',
      value: current.length,
      hint: 'Updated in this period',
      delta: delta(current.length, previous?.length ?? 0, true),
    },
    {
      key: 'rate',
      label: 'Recovery rate',
      value: currentRate?.value ?? 0,
      suffix: '%',
      hint: currentRate ? `${currentRate.recovered} of ${currentRate.finished} finished` : 'None finished yet',
      delta: rateDelta,
    },
    {
      key: 'failed',
      label: 'Failed requests',
      value: failed,
      hint: `Across ${current.length} ${current.length === 1 ? 'incident' : 'incidents'}`,
      delta: delta(failed, previous ? sum(previous) : 0, true),
    },
    {
      key: 'attention',
      label: 'Needs attention',
      value: attention,
      hint: 'Stopped, needs a person',
      delta: delta(attention, previous ? countGroup(previous, 'attention') : 0, true),
      highlight: attention > 0 ? 'coral' : undefined,
    },
  ];
}

/* ----------------------------------------------------------- the insight */

function age(fromIso: string, now: number): string {
  const minutes = Math.max(1, Math.round((now - new Date(fromIso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const days = Math.round(hours / 24);
  return `${days} days`;
}

export interface Insight {
  lines: string[];
  /** The incident the first line is about, if any. */
  incidentId: string | null;
}

/**
 * Plain rules over the numbers above. It is labelled as a summary, not as a
 * model's opinion, because no model writes it.
 */
export function buildInsight(current: IncidentListItem[], waiting: IncidentListItem[], now: number): Insight {
  const lines: string[] = [];
  let incidentId: string | null = null;

  if (waiting.length > 0) {
    const oldest = [...waiting].sort((a, b) => time(a) - time(b))[0];
    incidentId = oldest.incident_id;
    lines.push(
      waiting.length === 1
        ? `A recovery plan for ${oldest.app_id} has waited ${age(oldest.updated_at, now)} for your decision. Plans expire, so approve or reject it soon.`
        : `${waiting.length} recovery plans are waiting for your decision. The oldest, for ${oldest.app_id}, has waited ${age(oldest.updated_at, now)}.`,
    );
  }

  const attention = current.filter((item) => groupOf(item.state) === 'attention');
  if (attention.length > 0) {
    const label = STATE_META[attention[0].state].label.toLowerCase();
    lines.push(
      attention.length === 1
        ? `One incident stopped at “${label}” and will not continue without a person.`
        : `${attention.length} incidents stopped and will not continue without a person.`,
    );
  }

  const finished = rate(current);
  if (finished && lines.length < 2) {
    lines.push(
      finished.value === 100
        ? `Every finished incident in this period recovered (${finished.finished} of ${finished.finished}).`
        : `${finished.recovered} of ${finished.finished} finished incidents recovered in this period.`,
    );
  }

  if (lines.length === 0) lines.push('No incidents were updated in this period.');
  return { lines, incidentId };
}

/* ------------------------------------------------------------ export CSV */

function cell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(items: IncidentListItem[]): string {
  const header = ['incident_id', 'app_id', 'state', 'status', 'failed_requests', 'updated_at', 'mode'];
  const rows = items.map((item) =>
    [item.incident_id, item.app_id, item.state, STATE_META[item.state].label, item.failed_requests, item.updated_at, item.mode]
      .map(cell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}
