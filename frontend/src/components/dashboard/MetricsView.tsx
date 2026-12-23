import { animate, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  ChevronDown,
  ChevronsUpDown,
  Download,
  Lightbulb,
  ListFilter,
  Minus,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { STATE_META, formatDateTime, formatShortDateTime } from '../../format';
import { DURATION, EASE_OUT, EASE_REVEAL, usePrefersReducedMotion } from '../../motion';
import { paths } from '../../router';
import type { Capabilities, IncidentListItem } from '../../types';
import { StateBadge } from '../Badge';
import type { Delta, Filters, GroupKey, Kpi, RangeKey } from './metrics';
import { GROUPS, RANGES, buildBuckets, buildInsight, computeKpis, groupOf, rangeOf, scope, toCsv } from './metrics';

/*
 * The history view: numbers, charts and a filterable table. It sits behind the
 * Overview's Metrics tab so the main screen stays on the live pipeline.
 */

// Recharts is only needed here, so it arrives in its own chunk.
const ActivityChart = lazy(() => import('./OverviewCharts').then((m) => ({ default: m.ActivityChart })));
const FailedTrend = lazy(() => import('./OverviewCharts').then((m) => ({ default: m.FailedTrend })));

/** Re-renders on an interval so relative times ("synced 2 min ago") stay true. */
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Counts up once when the number first appears, then follows changes. */
function Count({ value }: { value: number }) {
  const node = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const reduceMotion = usePrefersReducedMotion();

  // React leaves this span's text alone (it renders no children), so the
  // number never flashes to its final value before the count-up starts.
  useLayoutEffect(() => {
    if (node.current && node.current.textContent === '') node.current.textContent = String(previous.current);
  }, []);

  useEffect(() => {
    const element = node.current;
    if (!element) return undefined;
    if (reduceMotion) {
      element.textContent = value.toLocaleString();
      previous.current = value;
      return undefined;
    }
    const controls = animate(previous.current, value, {
      duration: DURATION.slow * 1.5,
      ease: EASE_OUT,
      onUpdate: (latest) => {
        element.textContent = Math.round(latest).toLocaleString();
      },
    });
    previous.current = value;
    return () => controls.stop();
  }, [value, reduceMotion]);

  return <span ref={node} />;
}

/* -------------------------------------------------------------- controls */

function Picker({
  icon,
  label,
  value,
  onChange,
  children,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="picker">
      <span className="picker-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="visually-hidden">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <ChevronDown size={14} aria-hidden="true" className="picker-chevron" />
    </label>
  );
}

function downloadCsv(items: IncidentListItem[], rangeLabel: string) {
  const blob = new Blob([toCsv(items)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `incidentpilot-${rangeLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ KPIs */

function DeltaPill({ delta }: { delta: Delta | null }) {
  if (!delta) return null;
  const Icon = delta.trend === 'up' ? ArrowUpRight : delta.trend === 'down' ? ArrowDownRight : Minus;
  return (
    <span className={`delta ${delta.sentiment}`} title={delta.description}>
      <Icon size={13} aria-hidden="true" />
      {delta.text}
      <span className="visually-hidden">. {delta.description}</span>
    </span>
  );
}

function KpiCard({ kpi, index }: { kpi: Kpi; index: number }) {
  return (
    <motion.article
      className={kpi.highlight ? `kpi highlight-${kpi.highlight}` : 'kpi'}
      aria-labelledby={`kpi-${kpi.key}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_REVEAL, delay: index * 0.06 }}
    >
      <h3 id={`kpi-${kpi.key}`} className="kpi-label">
        {kpi.label}
      </h3>
      <p className="kpi-value">
        <Count value={kpi.value} />
        {kpi.suffix}
      </p>
      <div className="kpi-foot">
        {kpi.delta ? <DeltaPill delta={kpi.delta} /> : kpi.key === 'waiting' ? <span className="delta neutral">Right now</span> : null}
        <span className="kpi-hint">{kpi.hint}</span>
      </div>
    </motion.article>
  );
}

/* ---------------------------------------------------------------- panels */

function Card({
  id,
  title,
  aside,
  className,
  children,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className ? `card ${className}` : 'card'} aria-labelledby={id}>
      <header className="card-head">
        <h2 id={id}>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

function ChartFallback({ height }: { height: number }) {
  return <div className="skeleton" style={{ height }} aria-hidden="true" />;
}

function StatusBars({ items }: { items: IncidentListItem[] }) {
  const total = items.length;
  return (
    <div className="status-bars" aria-labelledby="status-heading" role="group">
      <div className="panel-head">
        <h3 id="status-heading">By status</h3>
        <p>
          <b>
            <Count value={total} />
          </b>{' '}
          in this period
        </p>
      </div>
      <ul>
        {GROUPS.map((group) => {
          const count = items.filter((item) => groupOf(item.state) === group.key).length;
          const share = total ? Math.round((count / total) * 100) : 0;
          return (
            <li key={group.key} className={count === 0 ? 'zero' : undefined}>
              <div className="status-row">
                <span>{group.label}</span>
                <span className="status-count">
                  <b>{count}</b> · {share}%
                </span>
              </div>
              <div className="status-track" aria-hidden="true">
                <motion.span
                  className={`status-fill group-${group.key}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${share}%` }}
                  transition={{ duration: 0.6, ease: EASE_REVEAL }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type SortKey = 'status' | 'failed' | 'updated';

function SortHeader({
  label,
  column,
  sort,
  onSort,
  numeric,
}: {
  label: string;
  column: SortKey;
  sort: { key: SortKey; dir: 'asc' | 'desc' };
  onSort: (key: SortKey) => void;
  numeric?: boolean;
}) {
  const current = sort.key === column;
  return (
    <th scope="col" aria-sort={current ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={numeric ? 'num' : undefined}>
      <button type="button" className={current ? 'sort active' : 'sort'} onClick={() => onSort(column)}>
        {label}
        <ChevronsUpDown size={13} aria-hidden="true" />
      </button>
    </th>
  );
}

const STATUS_ORDER = GROUPS.flatMap((group) => group.states);

function IncidentTable({ items }: { items: IncidentListItem[] }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'updated', dir: 'desc' });

  const rows = useMemo(() => {
    const sign = sort.dir === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => {
      if (sort.key === 'failed') return sign * (a.failed_requests - b.failed_requests);
      if (sort.key === 'status') return sign * (STATUS_ORDER.indexOf(a.state) - STATUS_ORDER.indexOf(b.state));
      return sign * (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime());
    });
  }, [items, sort]);

  const onSort = (key: SortKey) =>
    setSort((current) => (current.key === key ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'status' ? 'asc' : 'desc' }));

  return (
    <Card id="recent-heading" title="Incidents" className="recent" aside={<a href={paths.incidents}>Open the workbench</a>}>
      {rows.length === 0 ? (
        <p className="card-empty">No incidents match these filters in this period. Try a longer date range.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <SortHeader label="Status" column="status" sort={sort} onSort={onSort} />
                <th scope="col">Incident</th>
                <th scope="col">Application</th>
                <SortHeader label="Failed requests" column="failed" sort={sort} onSort={onSort} numeric />
                <SortHeader label="Last updated" column="updated" sort={sort} onSort={onSort} numeric />
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 10).map((item) => (
                <tr key={item.incident_id}>
                  <td>
                    <StateBadge state={item.state} />
                  </td>
                  <td>
                    <a href={paths.incident(item.incident_id)} title={STATE_META[item.state].blurb}>
                      <code>{item.incident_id}</code>
                    </a>
                  </td>
                  <td>{item.app_id}</td>
                  <td className="num">{item.failed_requests}</td>
                  <td className="num">
                    <time dateTime={item.updated_at} title={formatDateTime(item.updated_at)}>
                      {formatShortDateTime(item.updated_at)}
                    </time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 10 && <p className="table-more">Showing the 10 newest of {rows.length}. The workbench lists them all.</p>}
        </div>
      )}
    </Card>
  );
}

function InsightBanner({ lines, incidentId }: { lines: string[]; incidentId: string | null }) {
  return (
    <section className="insight" aria-labelledby="insight-heading">
      <span className="insight-icon" aria-hidden="true">
        <Lightbulb size={18} />
      </span>
      <div className="insight-body">
        <h2 id="insight-heading">
          Summary <span>worked out by rules from the numbers on this page</span>
        </h2>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {incidentId && (
        <a className="insight-action" href={paths.incident(incidentId)}>
          Review the waiting plan
        </a>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ view */

export function Metrics({ capabilities, items }: { capabilities: Capabilities | null; items: IncidentListItem[] }) {
  const now = useNow(30_000);
  const [filters, setFilters] = useState<Filters>({ range: '30d', app: 'all', group: 'all' });
  const range = rangeOf(filters.range);

  const apps = useMemo(() => {
    const known = new Map((capabilities?.applications ?? []).map((app) => [app.app_id, app.label]));
    for (const item of items) if (!known.has(item.app_id)) known.set(item.app_id, item.app_id);
    return [...known];
  }, [capabilities, items]);

  const { current, previous } = useMemo(() => scope(items, filters, now), [items, filters, now]);
  const waiting = useMemo(
    () => items.filter((item) => item.state === 'awaiting_approval' && (filters.app === 'all' || item.app_id === filters.app)),
    [items, filters.app],
  );
  const kpis = useMemo(() => computeKpis(current, previous, waiting.length, filters.range), [current, previous, waiting.length, filters.range]);
  const buckets = useMemo(() => buildBuckets(current, filters.range, now), [current, filters.range, now]);
  const insight = useMemo(() => buildInsight(current, waiting, now), [current, waiting, now]);

  return (
    <>
      <div className="metrics-tools" role="group" aria-label="Filters">
        <Picker
          icon={<CalendarDays size={15} />}
          label="Date range"
          value={filters.range}
          onChange={(value) => setFilters((f) => ({ ...f, range: value as RangeKey }))}
        >
          {RANGES.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </Picker>
        <Picker icon={<Boxes size={15} />} label="Application" value={filters.app} onChange={(value) => setFilters((f) => ({ ...f, app: value }))}>
          <option value="all">All applications</option>
          {apps.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Picker>
        <Picker
          icon={<ListFilter size={15} />}
          label="Status"
          value={filters.group}
          onChange={(value) => setFilters((f) => ({ ...f, group: value as GroupKey | 'all' }))}
        >
          <option value="all">All statuses</option>
          {GROUPS.map((group) => (
            <option key={group.key} value={group.key}>
              {group.label}
            </option>
          ))}
        </Picker>
        <button type="button" className="button" onClick={() => downloadCsv(current, range.label)} disabled={current.length === 0}>
          <Download size={15} aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <section className="kpis" aria-label={`Key numbers, ${range.label.toLowerCase()}`}>
        {kpis.map((kpi, index) => (
          <KpiCard key={kpi.key} kpi={kpi} index={index} />
        ))}
      </section>

      <div className="bento">
        <Card
          id="activity-heading"
          title="Incidents over time"
          className="span-8 activity"
          aside={<p className="card-note">By last update · {range.label.toLowerCase()}</p>}
        >
          <Suspense fallback={<ChartFallback height={290} />}>
            <ActivityChart key={filters.range} buckets={buckets} />
          </Suspense>
        </Card>

        <section className="card span-4 dual" aria-label="Trend and status">
          <div className="trend">
            <div className="panel-head">
              <h3>Failed requests</h3>
              <p>
                <b>{kpis.find((kpi) => kpi.key === 'failed')?.value.toLocaleString()}</b> in this period
              </p>
            </div>
            <Suspense fallback={<ChartFallback height={120} />}>
              <FailedTrend key={filters.range} buckets={buckets} />
            </Suspense>
          </div>
          <StatusBars items={current} />
        </section>

        <div className="span-12 stack">
          <InsightBanner lines={insight.lines} incidentId={insight.incidentId} />
          <IncidentTable items={current} />
        </div>
      </div>
    </>
  );
}
