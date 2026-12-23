import { AnimatePresence, motion } from 'motion/react';
import { Building2, ChevronDown, Clock, Cloud, FlaskConical, Plus, Radio, X } from 'lucide-react';
import type { SyntheticEvent } from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { useAuth } from '../auth';
import type { DemoRunState } from '../components/DemoPanel';
import { usePipelineRunner } from '../components/DemoPanel';
import { ActivityFeed } from '../components/pipeline/ActivityFeed';
import type { Period } from '../components/pipeline/derive';
import {
  FAILED_RECOVERY_STATES,
  PERIODS,
  activityFeed,
  commandMetrics,
  previousPeriod,
  timingOf,
  withinPeriod,
} from '../components/pipeline/derive';
import type { KpiFilter } from '../components/overview/KpiCards';
import { KpiCards } from '../components/overview/KpiCards';
import { ApprovalDrawer } from '../components/pipeline/Approvals';
import { ConnectPanel } from '../components/overview/ConnectPanel';
import { HandoverBoard } from '../components/overview/HandoverBoard';
import { PipelineRunner } from '../components/pipeline/PipelineRunner';
import { PipelineStepper } from '../components/pipeline/PipelineStepper';
import { RunsTable } from '../components/pipeline/RunsTable';
import { ContextChip } from '../components/overview/PanelHead';
import { progressOf, stagesFor } from '../components/pipeline/stages';
import { Button } from '../components/ui/Button';
import { cx } from '../components/ui/cx';
import { StatusPill } from '../components/ui/StatusPill';
import type { PillTone } from '../components/ui/StatusPill';
import type { IncidentListState } from '../hooks';
import { useEventLog, useNow } from '../hooks';
import { revealVariants } from '../motion';
import type { Capabilities, IncidentState } from '../types';

/** What each key figure filters the runs table to. */
const STATE_FILTERS: Record<Exclude<KpiFilter, 'all'>, { label: string; match: (state: IncidentState) => boolean }> = {
  recovered: { label: 'Resolved', match: (state) => state === 'recovered' },
  awaiting: { label: 'Awaiting approval', match: (state) => state === 'awaiting_approval' },
  failed: { label: 'Failed recoveries', match: (state) => FAILED_RECOVERY_STATES.has(state) },
};

/** Rows of the page glide into place when one above them changes height. */
const ROW_LAYOUT = { layout: 'position' as const, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const } };

function syncedLabel(syncedAt: number | null, now: number): string {
  if (!syncedAt) return 'Connecting';
  const seconds = Math.max(0, Math.round((now - syncedAt) / 1000));
  if (seconds < 45) return 'Live, synced just now';
  return `Live, synced ${Math.round(seconds / 60)} min ago`;
}

function Welcome({ name, live, onDismiss }: { name: string; live: boolean; onDismiss: () => void }) {
  return (
    <motion.section
      className="welcome"
      aria-labelledby="welcome-heading"
      variants={revealVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="welcome-inner">
        <div>
          <h2 id="welcome-heading">Welcome, {name.split(/\s+/)[0]}. You are signed in.</h2>
          <p>
            {live
              ? 'This deployment is connected to a live AWS account. Approving a plan here changes a real service.'
              : 'Start with a practice run below. It runs on this machine, so you can approve and reject plans without touching anything real.'}
          </p>
        </div>
        <button type="button" className="icon-button" onClick={onDismiss} aria-label="Dismiss welcome message">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </motion.section>
  );
}

interface Props {
  capabilities: Capabilities | null;
  list: IncidentListState;
  demo: DemoRunState;
}

export function Overview({ capabilities, list, demo }: Props) {
  const { account, isNewAccount, acknowledgeWelcome } = useAuth();
  const { items, loading, error, syncedAt } = list;
  const now = useNow(15_000);
  const [stageFilter, setStageFilterState] = useState<number | null>(null);
  const [stateFilter, setStateFilter] = useState<Exclude<KpiFilter, 'all'> | null>(null);
  // One filter at a time: a stage and a key figure replace each other.
  const setStageFilter = useCallback((stage: number | null) => {
    setStageFilterState(stage);
    setStateFilter(null);
  }, []);
  const [period, setPeriod] = useState<Period>('all');
  const [reviewId, setReviewId] = useState<string | null>(null);
  const runnerRef = useRef<HTMLElement>(null);
  const log = useEventLog(items);

  // The period narrows the history: the figures, the runs and the activity.
  // What is waiting for a person, and where each incident is now, is not
  // history, so it is never narrowed: an approval from last week still waits.
  const scope = PERIODS.find((option) => option.key === period)?.phrase ?? null;
  const scoped = useMemo(() => withinPeriod(items, period, now), [items, period, now]);
  const waiting = useMemo(() => items.filter((item) => item.state === 'awaiting_approval'), [items]);
  const metrics = useMemo(
    () => ({ ...commandMetrics(scoped, log.byIncident, capabilities), awaiting: waiting.length }),
    [scoped, log.byIncident, capabilities, waiting.length],
  );
  const comparison = PERIODS.find((option) => option.key === period);
  const previous = useMemo(() => {
    const earlier = previousPeriod(items, period, now);
    return earlier ? commandMetrics(earlier, log.byIncident, capabilities) : null;
  }, [items, period, now, log.byIncident, capabilities]);
  // Every event, newest first: the panel shows five and the link counts them all.
  const feed = useMemo(() => activityFeed(scoped, log.byIncident, Number.POSITIVE_INFINITY), [scoped, log.byIncident]);
  const durations = useMemo(() => {
    const result: Record<string, number | null> = {};
    for (const item of items) {
      if (log.byIncident[item.incident_id]) result[item.incident_id] = timingOf(log.byIncident[item.incident_id]).durationMs;
    }
    return result;
  }, [items, log.byIncident]);

  const runner = usePipelineRunner(capabilities, demo, list.reload);
  const stages = useMemo(() => stagesFor(capabilities?.agent_mode), [capabilities?.agent_mode]);
  const firstLoad = loading && items.length === 0;
  const filtered =
    stateFilter !== null
      ? scoped.filter((item) => STATE_FILTERS[stateFilter].match(item.state))
      : stageFilter === null
        ? scoped
        : scoped.filter((item) => progressOf(item.state).stage === stageFilter);
  const runFilter =
    stateFilter !== null
      ? { kind: 'state' as const, label: STATE_FILTERS[stateFilter].label }
      : stageFilter !== null
        ? { kind: 'stage' as const, stage: stageFilter }
        : null;

  // The lab runner is folded away unless a practice run needs it: with no
  // incidents yet (it is the first thing to do) or while a run is half sent.
  // Once the person opens or closes it, their choice holds.
  const [labChoice, setLabChoice] = useState<boolean | null>(null);
  const runHalfDone = Boolean(runner.runId) && runner.submitted < runner.total;
  const labOpen = labChoice ?? ((!firstLoad && !error && items.length === 0) || runHalfDone);
  const onLabToggle = (event: SyntheticEvent<HTMLDetailsElement>) => {
    const open = event.currentTarget.open;
    if (open !== labOpen) setLabChoice(open);
  };

  const jump = (step: 1 | 2 | 3) => {
    setLabChoice(true);
    window.requestAnimationFrame(() => {
      const target = document.getElementById(`run-step-${step}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
    });
  };

  const showRuns = () =>
    window.requestAnimationFrame(() => document.getElementById('runs-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));

  const filterFromFigure = (filter: KpiFilter) => {
    setStageFilterState(null);
    // Selecting the active figure again clears it, like a pressed stage.
    setStateFilter(filter === 'all' || filter === stateFilter ? null : filter);
    showRuns();
  };

  const newRun = async () => {
    if (runner.runId && runner.submitted < runner.total) {
      // A run is half done: take the person to the step they are on.
      jump(3);
      return;
    }
    if (runner.runId) runner.reset();
    await runner.createRun();
    jump(2);
  };

  const closeReview = useCallback(() => setReviewId(null), []);
  const nothingWaiting = waiting.length === 0 && !firstLoad;

  const live = capabilities?.mode === 'aws_live';
  const labState = !runner.runId
    ? { tone: 'neutral' as PillTone, text: 'Not started' }
    : runner.submitted >= runner.total
      ? { tone: 'recovered' as PillTone, text: `${runner.total} requests sent` }
      : { tone: 'progress' as PillTone, text: `${runner.submitted}/${runner.total} requests sent` };

  return (
    <main className="overview ov" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <header className="mb-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line pb-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Overview</h1>
            <ul className="m-0 mt-2 flex list-none flex-wrap items-center gap-x-4 gap-y-1.5 p-0" aria-label="Workspace status">
              <li className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted">
                <span aria-hidden="true" className={cx('size-2 rounded-full', error ? 'bg-red-mark' : syncedAt ? 'bg-green-mark' : 'bg-line-strong')} />
                {error ? 'Not syncing' : syncedLabel(syncedAt, now)}
              </li>
              {account?.workspace && (
                <ContextChip icon={Building2} label="Workspace">
                  <span className="font-medium text-ink">{account.workspace}</span>
                </ContextChip>
              )}
              {capabilities && (
                <ContextChip icon={live ? Cloud : FlaskConical} label="Environment" tone={live ? 'live' : 'sim'}>
                  {live ? 'Live AWS' : 'Simulation mode'}
                </ContextChip>
              )}
              {capabilities && (
                <ContextChip icon={Radio} label="Investigator">
                  {capabilities.agent_mode === 'stub' ? 'Rules-based investigator (read-only)' : 'Model investigator (read-only)'}
                </ContextChip>
              )}
            </ul>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative inline-flex h-8 items-center text-[13px] text-ink">
              <Clock size={14} aria-hidden="true" className="pointer-events-none absolute left-2.5 text-ink-muted" />
              <span className="sr-only">Period</span>
              {/* The select is the one control: its own border, no box around it. */}
              <select
                className="h-8 cursor-pointer appearance-none rounded-control border border-line-control bg-surface py-0 pr-8 pl-8 text-[13px] text-ink hover:bg-subtle"
                value={period}
                onChange={(event) => setPeriod(event.target.value as Period)}
              >
                {PERIODS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-2.5 text-ink-muted" />
            </label>
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus size={14} aria-hidden="true" />}
              onClick={() => void newRun()}
              disabled={!capabilities || runner.busy !== null}
            >
              {runner.busy === 'run' ? 'Creating run…' : 'New run'}
            </Button>
          </div>
        </header>

        <AnimatePresence initial={false}>
          {isNewAccount && account && (
            <Welcome key="welcome" name={account.name} live={live} onDismiss={acknowledgeWelcome} />
          )}
        </AnimatePresence>

        {error && (
          <div className="alert error" role="alert">
            <span aria-hidden="true">!</span>
            <div className="body">
              <h4>Incidents could not be loaded</h4>
              <p>{error.message}</p>
              <button type="button" className="button small" onClick={list.reload}>
                Try again
              </button>
            </div>
          </div>
        )}

        <div className="pipeline-view ov-grid">
          {!firstLoad && !error && items.length === 0 && (
            <section className="first-run" aria-labelledby="first-run-heading">
              <h2 id="first-run-heading">Run your first incident</h2>
              <p>
                Nothing has been recorded yet. Use the pipeline runner to break the sample application on purpose and
                watch it move through all six stages, up to a plan for you to approve.
              </p>
            </section>
          )}

          {/* Always in the page, so a screen reader hears the period change. It
              is out of the grid flow, so it adds no gap while empty. */}
          <div role="status" className="visually-hidden">
            {scope ? `Showing incidents updated ${scope}.` : 'Showing all incidents.'}
          </div>
          {scope && (
            <p className="card-note">
              Showing incidents updated {scope}. Waiting approvals and the stage counts always show what is happening
              now.
            </p>
          )}

          {account && <ConnectPanel accountId={account.id} />}

          {/* Where every incident is now, by stage; the decisions sit in the
              widened Awaiting approval column. The whole list, never the
              period-scoped one, so the counts add up to it. */}
          <motion.div className="ov-row ov-row-full" data-row="approvals" data-quiet={nothingWaiting || undefined} {...ROW_LAYOUT}>
            <HandoverBoard
              items={items}
              stages={stages}
              loading={firstLoad}
              failed={Boolean(error) && items.length === 0}
              stale={Boolean(error) && items.length > 0}
              onReview={setReviewId}
              onChanged={list.reload}
            />
          </motion.div>

          <motion.div className="ov-row ov-row-full" {...ROW_LAYOUT}>
            <KpiCards
              metrics={metrics}
              previous={previous}
              comparison={comparison?.ms ? `previous ${comparison.label.replace(/^Last /, '').toLowerCase()}` : null}
              loading={firstLoad || log.loading}
              failed={Boolean(error) && items.length === 0}
              scope={scope}
              activeFilter={stateFilter}
              onFilter={filterFromFigure}
            />
          </motion.div>

          <motion.div className="ov-row ov-row-full" {...ROW_LAYOUT}>
            <PipelineStepper
              stages={stages}
              items={items}
              runner={runner}
              filter={stageFilter}
              onFilter={setStageFilter}
              onJump={jump}
              events={log.byIncident}
              failedLogs={log.failed}
              loading={loading}
              error={error}
              syncedAt={syncedAt}
              now={now}
              onReview={setReviewId}
            />
          </motion.div>

          <motion.div className="ov-row ov-row-full" {...ROW_LAYOUT}>
            <details className="lab rounded-card border border-line bg-surface" open={labOpen} onToggle={onLabToggle}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[13px]">
                <FlaskConical size={15} aria-hidden="true" className="text-ink-muted" />
                <span className="font-semibold text-ink">Lab runner</span>
                <StatusPill tone={labState.tone}>{labState.text}</StatusPill>
                <span className="text-ink-faint">Break the sample app on purpose, then watch it recover</span>
              </summary>
              <div className="border-t border-line p-4">
                {capabilities ? (
                  <PipelineRunner ref={runnerRef} runner={runner} embedded />
                ) : (
                  <div aria-busy="true" aria-label="Loading pipeline runner">
                    <div className="skeleton" style={{ height: 160 }} />
                  </div>
                )}
              </div>
            </details>
          </motion.div>

          <motion.div className="ov-row ov-row-history" {...ROW_LAYOUT}>
            {firstLoad ? (
              <div className="card" aria-busy="true" aria-label="Loading runs">
                <div className="skeleton" style={{ height: 160 }} />
              </div>
            ) : (
              <RunsTable
                items={filtered}
                stages={stages}
                filter={runFilter}
                onClearFilter={() => setStageFilter(null)}
                durations={durations}
                events={log.byIncident}
                failed={log.failed}
                scope={scope}
              />
            )}
            <ActivityFeed entries={feed} stages={stages} loading={firstLoad || log.loading} limit={5} />
          </motion.div>
          {log.failed.size > 0 && (
            <p className="card-note" role="status">
              {log.failed.size === 1 ? 'One event log' : `${log.failed.size} event logs`} could not be loaded
              {log.error ? ` (${log.error.message})` : ''}. Timings for {log.failed.size === 1 ? 'that run' : 'those runs'} may be
              out of date; the rest are current.
            </p>
          )}
        </div>
      </div>

      <ApprovalDrawer incidentId={reviewId} stages={stages} onClose={closeReview} onChanged={list.reload} />
    </main>
  );
}
