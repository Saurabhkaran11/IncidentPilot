import { animate, useReducedMotion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Gauge,
  Hourglass,
  Layers,
  Minus,
  Plug,
  Timer,
  UserRoundCheck,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { paths } from '../../router';
import { EmptyAwareGrid } from '../ui/EmptyAwareGrid';
import { GlassCard } from '../ui/GlassCard';
import { StatusPill } from '../ui/StatusPill';
import type { CommandMetrics } from '../pipeline/derive';
import { change, formatSpan } from '../pipeline/derive';

/** Runs-table filters a card can open, in the Overview itself. */
export type KpiFilter = 'all' | 'recovered' | 'awaiting' | 'failed';

/**
 * A small trend line, oldest point on the left. Drawn only with two or more
 * real points; it draws in once (CSS), and not at all with reduced motion.
 */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const width = 76;
  const height = 24;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const step = width / (values.length - 1);
  const points = values.map((value, i) => `${(i * step).toFixed(1)},${(height - 2 - ((value - min) / range) * (height - 4)).toFixed(1)}`);
  const [lastX, lastY] = points[points.length - 1].split(',');
  // Hidden from assistive technology: the card's name should stay short, and
  // the same series is listed on the Performance page.
  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
      <polyline points={points.join(' ')} pathLength={1} />
      <circle cx={lastX} cy={lastY} r={2} />
    </svg>
  );
}

/**
 * The value counts from the previous one to the new one when the data
 * changes. Screen readers get only the final value; reduced motion jumps.
 */
function AnimatedValue({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduce || from.current === value) {
      setShown(value);
      from.current = value;
      return undefined;
    }
    const controls = animate(from.current, value, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setShown(latest),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="visually-hidden">{format(value)}</span>
    </>
  );
}

type Trend =
  | { kind: 'change'; ratio: number | null; upIsGood: boolean | null }
  | { kind: 'points'; delta: number | null; upIsGood: boolean }
  | { kind: 'now' }
  | null;

function TrendLine({ trend, comparison }: { trend: Trend; comparison: string | null }) {
  if (!trend) return null;
  if (trend.kind === 'now') return <span className="kpi-trend now">Live now</span>;
  if (!comparison) return null;
  const amount = trend.kind === 'change' ? trend.ratio : trend.delta;
  if (amount === null) {
    return <span className="kpi-trend flat">Nothing to compare in the {comparison}</span>;
  }
  const up = amount > 0;
  const flat = Math.abs(amount) < 0.005;
  const good = flat || trend.upIsGood === null ? null : up === trend.upIsGood;
  const text = trend.kind === 'change' ? `${Math.round(Math.abs(amount) * 100)}%` : `${Math.round(Math.abs(amount) * 100)} pts`;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`kpi-trend ${flat ? 'flat' : good === null ? 'neutral' : good ? 'good' : 'bad'}`}>
      <Icon size={13} aria-hidden="true" />
      <span className="visually-hidden">{flat ? 'No change' : up ? 'Up' : 'Down'} </span>
      {flat ? 'No change' : text}
      <span className="kpi-trend-period"> vs {comparison}</span>
    </span>
  );
}

interface CardSpec {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Null shows a dash: there is no data behind the figure yet. */
  value: number | null;
  format: (n: number) => string;
  /** Shown in place of a number for a figure the product does not measure. */
  unmeasured?: string;
  note: ReactNode;
  definition: string;
  status?: 'attention' | 'alert' | 'ok';
  trend: Trend;
  spark?: number[];
  href?: string;
  filter?: KpiFilter;
}

function Card({
  spec,
  comparison,
  loading,
  active,
  onFilter,
}: {
  spec: CardSpec;
  comparison: string | null;
  loading: boolean;
  active: boolean;
  onFilter: (filter: KpiFilter) => void;
}) {
  const tipId = useId();
  // Escape hides the definition without moving the pointer or focus (WCAG 1.4.13);
  // it comes back the next time the card is hovered or focused.
  const [tipDismissed, setTipDismissed] = useState(false);
  const Icon = spec.icon;
  const interactive = Boolean(spec.href || spec.filter);
  const body = (
    <>
      <span className="kpi-head">
        <span className="kpi-icon" aria-hidden="true">
          <Icon size={16} />
        </span>
        <span className="kpi-label">{spec.label}</span>
        {spec.status && spec.status !== 'ok' && <span className={`kpi-status ${spec.status}`} aria-hidden="true" />}
      </span>
      <span className="kpi-value-row">
        <span className={`kpi-value${spec.unmeasured ? ' unmeasured' : ''}`}>
          {spec.unmeasured ? (
            spec.unmeasured
          ) : loading ? (
            <span className="kpi-skeleton" aria-label="Loading" />
          ) : spec.value === null ? (
            '—'
          ) : (
            <AnimatedValue value={spec.value} format={spec.format} />
          )}
        </span>
        {!loading && spec.spark && <Sparkline values={spec.spark} />}
      </span>
      <span className="kpi-foot">
        {!loading && !spec.unmeasured && <TrendLine trend={spec.trend} comparison={comparison} />}
        <span className="kpi-note">{spec.note}</span>
      </span>
    </>
  );

  const className = `kpi-card${spec.status ? ` status-${spec.status}` : ''}${active ? ' active' : ''}${interactive ? ' interactive' : ''}`;
  return (
    <li
      className={`kpi-cell${tipDismissed ? ' tip-dismissed' : ''}`}
      onKeyDown={interactive ? (event) => event.key === 'Escape' && setTipDismissed(true) : undefined}
      onMouseLeave={tipDismissed ? () => setTipDismissed(false) : undefined}
      onBlur={tipDismissed ? () => setTipDismissed(false) : undefined}
    >
      {spec.href ? (
        <a className={className} href={spec.href} aria-describedby={tipId}>
          {body}
        </a>
      ) : spec.filter ? (
        <button
          type="button"
          className={className}
          onClick={() => onFilter(spec.filter!)}
          aria-pressed={active}
          aria-describedby={tipId}
        >
          {body}
        </button>
      ) : (
        <div className={className}>{body}</div>
      )}
      {interactive && (
        <span role="tooltip" id={tipId} className="kpi-tip">
          {spec.definition}
        </span>
      )}
    </li>
  );
}

/**
 * A figure kept out of the main strip: one the product does not measure, or a
 * fact about the system rather than about incidents. One compact line each.
 */
function NoteRow({ spec }: { spec: CardSpec }) {
  const Icon = spec.icon;
  const body = (
    <>
      <span className="kpi-note-icon" aria-hidden="true">
        <Icon size={14} />
      </span>
      <span className="kpi-note-label">{spec.label}</span>
      {spec.unmeasured ? (
        <StatusPill>{spec.unmeasured}</StatusPill>
      ) : (
        <b className="kpi-note-value">{spec.value === null ? '—' : spec.format(spec.value)}</b>
      )}
      <span className="kpi-note-text">{spec.note}</span>
    </>
  );
  return spec.href ? (
    <a className="kpi-note-row" href={spec.href} title={spec.definition || undefined}>
      {body}
    </a>
  ) : (
    <div className="kpi-note-row">{body}</div>
  );
}

/** Kept out of the main strip; see NoteRow. */
const NOTE_KEYS = new Set(['hours', 'playbooks', 'integrations']);

const percent = (n: number) => `${Math.round(n * 100)}%`;
const whole = (n: number) => String(Math.round(n));

/**
 * The figures at the top of the Overview. Six about incidents lead, in one
 * strip; the two the product does not measure, and the playbook count, sit
 * behind a disclosure under it. Every value comes from the incident list, the
 * event logs or the capabilities; none is estimated.
 */
export function KpiCards({
  metrics: m,
  previous: p,
  comparison,
  buckets,
  loading,
  failed,
  scope,
  activeFilter,
  onFilter,
}: {
  metrics: CommandMetrics;
  /** The same figures for the window before the chosen period; null for all time. */
  previous: CommandMetrics | null;
  /** "previous 7 days", or null for all time. */
  comparison: string | null;
  /** Incidents updated per slice of the period, oldest first. */
  buckets: number[];
  loading: boolean;
  /** The incident list could not be loaded. */
  failed: boolean;
  scope: string | null;
  activeFilter: KpiFilter | null;
  onFilter: (filter: KpiFilter) => void;
}) {
  const unknown = failed ? 'Incidents could not be loaded' : null;
  const cards: CardSpec[] = [
    {
      key: 'total',
      label: 'Total incidents',
      icon: Layers,
      value: failed ? null : m.total,
      format: whole,
      note: unknown ?? (scope ? `Updated ${scope}` : 'All recorded, any state'),
      definition: 'Incidents in the chosen period, in any state. Opens every run in the table below.',
      trend: p ? { kind: 'change', ratio: change(m.total, p.total), upIsGood: false } : null,
      spark: buckets.some(Boolean) ? buckets : undefined,
      filter: 'all',
    },
    {
      key: 'recovered',
      label: 'Resolved',
      icon: CheckCircle2,
      value: failed ? null : m.recovered,
      format: whole,
      note: unknown ?? 'Recovered after a person approved the plan',
      definition:
        'Incidents that reached a verified recovery. Every one ran only after a person approved its plan; nothing here resolves without approval.',
      status: 'ok',
      trend: p ? { kind: 'change', ratio: change(m.recovered, p.recovered), upIsGood: true } : null,
      filter: 'recovered',
    },
    {
      key: 'awaiting',
      label: 'Pending approvals',
      icon: Hourglass,
      value: failed ? null : m.awaiting,
      format: whole,
      note: unknown ?? (m.awaiting ? 'Waiting on a decision now' : 'Nothing is waiting on you'),
      definition: 'Plans ready for a decision right now. Never narrowed by the period: an older plan still waits.',
      status: m.awaiting ? 'attention' : undefined,
      trend: { kind: 'now' },
      filter: 'awaiting',
    },
    {
      key: 'mttr',
      label: 'Mean time to recovery',
      icon: Timer,
      value: m.meanRecoveryMs,
      format: (n) => formatSpan(n),
      note:
        m.timedRecoveries > 0
          ? `MTTR over ${m.timedRecoveries} recover${m.timedRecoveries === 1 ? 'y' : 'ies'}, median ${formatSpan(m.medianRecoveryMs)}`
          : 'No recovery has finished yet',
      definition: 'Average time from an incident’s first event to its recovery receipt. Opens the Performance page.',
      trend: p ? { kind: 'change', ratio: change(m.meanRecoveryMs, p.meanRecoveryMs), upIsGood: false } : null,
      spark: m.recoveryTrend,
      href: paths.performance,
    },
    {
      key: 'success',
      label: 'Plan success rate',
      icon: Gauge,
      value: m.executionSuccess,
      format: percent,
      note: m.executions ? `${m.recovered} recovered of ${m.executions} approved plans run` : 'No approved plan has run yet',
      definition:
        'Of the approved plans the executor ran, the share that ended in a verified recovery. Opens the Performance page.',
      status: m.executionSuccess !== null && m.executionSuccess < 1 ? 'alert' : undefined,
      trend: p
        ? {
            kind: 'points',
            delta: m.executionSuccess !== null && p.executionSuccess !== null ? m.executionSuccess - p.executionSuccess : null,
            upIsGood: true,
          }
        : null,
      href: paths.performance,
    },
    {
      key: 'failed',
      label: 'Failed recoveries',
      icon: AlertTriangle,
      value: failed ? null : m.failedRecoveries,
      format: whole,
      note: unknown ?? (m.failedRecoveries ? 'Need someone to look' : 'None'),
      definition: 'Runs that need attention, or where the service came back but some requests did not. Shows them in the table below.',
      status: m.failedRecoveries ? 'alert' : undefined,
      trend: p ? { kind: 'change', ratio: change(m.failedRecoveries, p.failedRecoveries), upIsGood: false } : null,
      filter: 'failed',
    },
    {
      key: 'hours',
      label: 'Engineering hours saved',
      icon: UserRoundCheck,
      value: null,
      format: whole,
      unmeasured: 'Not measured',
      note: 'Needs a time-per-incident baseline, which the API does not record.',
      definition: '',
      trend: null,
    },
    {
      key: 'playbooks',
      label: 'Active playbooks',
      icon: BookOpen,
      value: m.activePlaybooks,
      format: whole,
      note: m.activePlaybooks === null ? 'Waiting for the control API' : 'Lambda alias rollback',
      definition: 'Playbooks the control API reports as enabled. Opens Playbooks.',
      trend: null,
      href: paths.playbooks,
    },
    {
      key: 'integrations',
      label: 'Integration health',
      icon: Plug,
      value: null,
      format: whole,
      unmeasured: 'Not measured',
      note:
        m.capabilitiesOn === null
          ? 'No health check exists yet.'
          : `No health check exists yet. ${m.capabilitiesOn} of ${m.capabilitiesTotal} capabilities are switched on.`,
      definition: 'The API reports which capabilities are on, not whether each integration is healthy. Opens Integrations.',
      trend: null,
      href: paths.integrations,
    },
  ];

  const core = cards.filter((spec) => !NOTE_KEYS.has(spec.key));
  const notes = cards.filter((spec) => NOTE_KEYS.has(spec.key));
  const unmeasured = notes.filter((spec) => spec.unmeasured).length;

  return (
    <section className="kpi-section" aria-label="Key figures" aria-busy={loading || undefined}>
      <ul className="kpi-grid">
        {core.map((spec) => (
          <Card
            key={spec.key}
            spec={spec}
            comparison={comparison}
            loading={loading && !spec.unmeasured}
            active={spec.filter !== undefined && spec.filter !== 'all' && activeFilter === spec.filter}
            onFilter={onFilter}
          />
        ))}
      </ul>
      <GlassCard as="details" compact className="kpi-notes">
        <summary>
          <span className="kpi-notes-title">System notes</span>
          {unmeasured > 0 && <StatusPill>{unmeasured} not measured</StatusPill>}
          <span className="kpi-notes-hint">Figures the API cannot back with data, and what is switched on</span>
        </summary>
        <EmptyAwareGrid min={300} label="System notes">
          {notes.map((spec) => (
            <NoteRow key={spec.key} spec={spec} />
          ))}
        </EmptyAwareGrid>
      </GlassCard>
    </section>
  );
}
