import { ArrowDownRight, ArrowUpRight, BookOpen, Minus, Plug, UserRoundCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { paths } from '../../router';
import { cx } from '../ui/cx';
import { KpiStrip } from '../ui/KpiStrip';
import type { KpiItem } from '../ui/KpiStrip';
import { StatusPill } from '../ui/StatusPill';
import type { CommandMetrics } from '../pipeline/derive';
import { change, formatSpan } from '../pipeline/derive';

/** Runs-table filters a figure can open, in the Overview itself. */
export type KpiFilter = 'all' | 'recovered' | 'awaiting' | 'failed';

type Trend =
  | { kind: 'change'; ratio: number | null; upIsGood: boolean | null }
  | { kind: 'points'; delta: number | null; upIsGood: boolean }
  | null;

function TrendLine({ trend, comparison }: { trend: Trend; comparison: string | null }) {
  if (!trend || !comparison) return null;
  const amount = trend.kind === 'change' ? trend.ratio : trend.delta;
  if (amount === null) return <span>Nothing to compare in the {comparison}</span>;
  const up = amount > 0;
  const flat = Math.abs(amount) < 0.005;
  const good = flat || trend.upIsGood === null ? null : up === trend.upIsGood;
  const text = trend.kind === 'change' ? `${Math.round(Math.abs(amount) * 100)}%` : `${Math.round(Math.abs(amount) * 100)} pts`;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx('inline-flex items-center gap-0.5', good === null ? '' : good ? 'text-green' : 'text-red')}>
      <Icon size={12} aria-hidden="true" />
      <span className="sr-only">{flat ? 'No change' : up ? 'Up' : 'Down'} </span>
      {flat ? 'No change' : text}
      <span className="text-ink-faint"> vs {comparison}</span>
    </span>
  );
}

const percent = (n: number) => `${Math.round(n * 100)}%`;
const whole = (n: number) => String(Math.round(n));

function NoteRow({
  icon: Icon,
  label,
  value,
  note,
  href,
  title,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  note: ReactNode;
  href?: string;
  title?: string;
}) {
  const body = (
    <>
      <Icon size={14} aria-hidden="true" className="shrink-0 text-ink-faint" />
      <span className="font-medium text-ink">{label}</span>
      {value}
      <span className="text-ink-faint">{note}</span>
    </>
  );
  const row = 'flex flex-wrap items-center gap-x-2 gap-y-1 py-2 text-[13px] no-underline';
  return href ? (
    <a className={cx(row, 'hover:bg-subtle')} href={href} title={title}>
      {body}
    </a>
  ) : (
    <div className={row}>{body}</div>
  );
}

/**
 * The figures at the top of the Overview: four in one strip (total incidents,
 * pending approvals, mean time to recovery, plan success rate), the two
 * run filters the strip used to carry (resolved, failed) as small toggles
 * under it, and the figures the product does not measure behind a disclosure.
 * Every value comes from the incident list, the event logs or the
 * capabilities; none is estimated, and a value with no data behind it shows a
 * dash with the reason.
 */
export function KpiCards({
  metrics: m,
  previous: p,
  comparison,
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
  loading: boolean;
  /** The incident list could not be loaded. */
  failed: boolean;
  scope: string | null;
  activeFilter: KpiFilter | null;
  onFilter: (filter: KpiFilter) => void;
}) {
  const unknown = failed ? 'Incidents could not be loaded' : null;
  const trend = (value: Trend): ReactNode => (value ? <TrendLine trend={value} comparison={comparison} /> : null);

  const items: KpiItem[] = [
    {
      key: 'total',
      label: 'Total incidents',
      value: failed ? null : whole(m.total),
      sub: unknown ?? (scope ? `Updated ${scope}` : 'All recorded, any state'),
      description: 'Incidents in the chosen period, in any state. Shows every run in the table below.',
      trend: trend(p ? { kind: 'change', ratio: change(m.total, p.total), upIsGood: false } : null),
      onClick: () => onFilter('all'),
    },
    {
      key: 'awaiting',
      label: 'Pending approvals',
      value: failed ? null : whole(m.awaiting),
      sub: unknown ?? (m.awaiting ? 'Waiting on a decision now' : 'Nothing is waiting on you'),
      description: 'Plans ready for a decision right now. Never narrowed by the period: an older plan still waits.',
      tone: m.awaiting ? 'awaiting' : undefined,
      pressed: activeFilter === 'awaiting',
      onClick: () => onFilter('awaiting'),
    },
    {
      key: 'mttr',
      label: 'Mean time to recovery',
      value: m.meanRecoveryMs === null ? null : formatSpan(m.meanRecoveryMs),
      sub:
        m.timedRecoveries > 0
          ? `Over ${m.timedRecoveries} recover${m.timedRecoveries === 1 ? 'y' : 'ies'}, median ${formatSpan(m.medianRecoveryMs)}`
          : 'No recovery has finished yet',
      description: 'Average time from an incident’s first event to its recovery receipt. Opens the Performance page.',
      trend: trend(p ? { kind: 'change', ratio: change(m.meanRecoveryMs, p.meanRecoveryMs), upIsGood: false } : null),
      href: paths.performance,
    },
    {
      key: 'success',
      label: 'Plan success rate',
      value: m.executionSuccess === null ? null : percent(m.executionSuccess),
      sub: m.executions ? `${m.recovered} recovered of ${m.executions} approved plans run` : 'No approved plan has run yet',
      description:
        'Of the approved plans the executor ran, the share that ended in a verified recovery. Opens the Performance page.',
      tone: m.executionSuccess !== null && m.executionSuccess < 1 ? 'attention' : undefined,
      trend: trend(
        p
          ? {
              kind: 'points',
              delta: m.executionSuccess !== null && p.executionSuccess !== null ? m.executionSuccess - p.executionSuccess : null,
              upIsGood: true,
            }
          : null,
      ),
      href: paths.performance,
    },
  ];

  const toggle = (filter: 'recovered' | 'failed', label: string, count: number, hint: string) => (
    <button
      type="button"
      key={filter}
      onClick={() => onFilter(filter)}
      aria-pressed={activeFilter === filter}
      title={hint}
      className={cx(
        'inline-flex h-8 items-center gap-2 rounded-control border px-3 text-[13px] font-medium',
        activeFilter === filter ? 'border-brand-line bg-brand-soft text-brand' : 'border-line-control bg-surface text-ink hover:bg-subtle',
      )}
    >
      {label}
      <span className="font-mono tabular-nums">{failed ? '—' : count}</span>
    </button>
  );

  return (
    <section className="flex flex-col gap-3" aria-label="Key figures" aria-busy={loading || undefined}>
      <KpiStrip items={items} loading={loading} />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter the runs by outcome">
        <span className="text-xs text-ink-muted">Filter runs:</span>
        {toggle('recovered', 'Resolved', m.recovered, 'Incidents that reached a verified recovery. Each ran only after a person approved its plan.')}
        {toggle('failed', 'Failed recoveries', m.failedRecoveries, 'Runs that need attention, or where the service came back but some requests did not.')}
      </div>

      <details className="group rounded-card border border-line bg-surface px-3">
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
          <span className="font-medium text-ink">System notes</span>
          <StatusPill>2 not measured</StatusPill>
          <span className="text-ink-faint">Figures the API cannot back with data, and what is switched on</span>
        </summary>
        <ul aria-label="System notes" className="m-0 list-none divide-y divide-line border-t border-line p-0">
          <li>
            <NoteRow
              icon={UserRoundCheck}
              label="Engineering hours saved"
              value={<StatusPill>Not measured</StatusPill>}
              note="Needs a time-per-incident baseline, which the API does not record."
            />
          </li>
          <li>
            <NoteRow
              icon={BookOpen}
              label="Active playbooks"
              value={<b className="font-mono tabular-nums">{m.activePlaybooks === null ? '—' : whole(m.activePlaybooks)}</b>}
              note={m.activePlaybooks === null ? 'Waiting for the control API' : 'Lambda alias rollback'}
              href={paths.playbooks}
              title="Playbooks the control API reports as enabled. Opens Playbooks."
            />
          </li>
          <li>
            <NoteRow
              icon={Plug}
              label="Integration health"
              value={<StatusPill>Not measured</StatusPill>}
              note={
                m.capabilitiesOn === null
                  ? 'No health check exists yet.'
                  : `No health check exists yet. ${m.capabilitiesOn} of ${m.capabilitiesTotal} capabilities are switched on.`
              }
              href={paths.integrations}
              title="The API reports which capabilities are on, not whether each integration is healthy. Opens Integrations."
            />
          </li>
        </ul>
      </details>
    </section>
  );
}
