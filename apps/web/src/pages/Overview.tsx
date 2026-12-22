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
  activityBuckets,
  activityFeed,
  commandMetrics,
  previousPeriod,
  timingOf,
  withinPeriod,
} from '../components/pipeline/derive';
import type { KpiFilter } from '../components/overview/KpiCards';
import { KpiCards } from '../components/overview/KpiCards';
import { ApprovalDrawer, PendingApprovals } from '../components/pipeline/Approvals';
import { PipelineRunner } from '../components/pipeline/PipelineRunner';
import { PipelineStepper } from '../components/pipeline/PipelineStepper';
import { RunsTable } from '../components/pipeline/RunsTable';
import { ContextChip } from '../components/overview/PanelHead';
import { progressOf, stagesFor } from '../components/pipeline/stages';
import { GlassCard } from '../components/ui/GlassCard';
import { StatusPill } from '../components/ui/StatusPill';
import type { IncidentListState } from '../hooks';
import { useEventLog, useNow } from '../hooks';
import { revealVariants } from '../motion';
import type { Capabilities, IncidentState } from '../types';
import '../styles/overview.css';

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
  const buckets = useMemo(() => activityBuckets(scoped, period, now), [scoped, period, now]);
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


  const live = capabilities?.mode === 'aws_live';
  const nothingWaiting = waiting.length === 0 && !firstLoad;
  const labState = !runner.runId
    ? { tone: 'neutral' as const, text: 'Not started' }
    : runner.submitted >= runner.total
      ? { tone: 'green' as const, text: `${runner.total} requests sent` }
      : { tone: 'blue' as const, text: `${runner.submitted}/${runner.total} requests sent` };

  return (
    <main className="overview ov" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <header className="overview-head ov-masthead glass">
          <div className="overview-title">
            <h1>Overview</h1>
            <ul className="ov-context" aria-label="Workspace status">
              <li className={error ? 'sync offline' : 'sync'}>
                {/* Keyed on the sync time, so the ping plays once per real sync, not forever. */}
                <span className="sync-dot" key={syncedAt ?? 0} aria-hidden="true" />
                {error ? 'Not syncing' : syncedLabel(syncedAt, now)}
              </li>
              {account?.workspace && (
                <ContextChip icon={Building2} label="Workspace">
                  <span className="overview-workspace">{account.workspace}</span>
                </ContextChip>
              )}
              {capabilities && (
                <ContextChip icon={live ? Cloud : FlaskConical} label="Environment" tone={live ? 'live' : 'sim'}>
                  {live ? 'Live AWS' : 'Simulation'}
                </ContextChip>
              )}
              {capabilities && (
                <ContextChip icon={Radio} label="Investigator">
                  {capabilities.agent_mode === 'stub' ? 'Rules-based investigator' : 'Model investigator'}
                </ContextChip>
              )}
            </ul>
          </div>
          <div className="overview-tools">
            <label className="picker">
              <span className="picker-icon" aria-hidden="true">
                <Clock size={15} />
              </span>
              <span className="visually-hidden">Period</span>
              <select value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
                {PERIODS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" className="picker-chevron" />
            </label>
            <button
              type="button"
              className="button primary"
              onClick={() => void newRun()}
              disabled={!capabilities || runner.busy !== null}
            >
              <Plus size={16} aria-hidden="true" />
              {runner.busy === 'run' ? 'Creating run…' : 'New run'}
            </button>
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

          {/* What needs a person comes first; with nothing waiting it is one line. */}
          <motion.div className={`ov-row ov-row-full ov-row-action${nothingWaiting ? ' quiet' : ''}`} {...ROW_LAYOUT}>
            <PendingApprovals items={waiting} stages={stages} loading={firstLoad} onReview={setReviewId} onChanged={list.reload} />
          </motion.div>

          <motion.div className="ov-row ov-row-full" {...ROW_LAYOUT}>
            <KpiCards
              metrics={metrics}
              previous={previous}
              comparison={comparison?.ms ? `previous ${comparison.label.replace(/^Last /, '').toLowerCase()}` : null}
              buckets={buckets}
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
            <GlassCard as="details" compact className="lab" open={labOpen} onToggle={onLabToggle}>
              <summary>
                <span className="lab-icon" aria-hidden="true">
                  <FlaskConical size={15} />
                </span>
                <span className="lab-title">Lab runner</span>
                <StatusPill tone={labState.tone}>{labState.text}</StatusPill>
                <span className="lab-hint">Break the sample app on purpose, then watch it recover</span>
              </summary>
              {capabilities ? (
                <PipelineRunner ref={runnerRef} runner={runner} embedded />
              ) : (
                <div aria-busy="true" aria-label="Loading pipeline runner">
                  <div className="skeleton" style={{ height: 160 }} />
                </div>
              )}
            </GlassCard>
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
