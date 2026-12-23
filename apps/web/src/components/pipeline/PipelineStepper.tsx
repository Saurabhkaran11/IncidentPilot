import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Check, CloudOff, ExternalLink, Pause, Play, Square, Terminal } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useRef, useState } from 'react';

import { STATE_META, eventLabel, formatShortDateTime, formatTime } from '../../format';
import { paths } from '../../router';
import type { IncidentEvent, IncidentListItem } from '../../types';
import type { PipelineRunner } from '../DemoPanel';
import { latestIncident, stageDetail } from '../overview/pipelineDetail';
import { formatSpan } from './derive';
import type { Stage, StepStatus } from './stages';
import { STATUS_WORD, progressOf, stepsFor } from './stages';

interface Tally {
  here: number;
  waiting: number;
  active: number;
  queued: number;
  done: number;
  halted: number;
  partial: number;
}

function tally(items: IncidentListItem[], stage: number): Tally {
  const result: Tally = { here: 0, waiting: 0, active: 0, queued: 0, done: 0, halted: 0, partial: 0 };
  for (const item of items) {
    const progress = progressOf(item.state);
    if (progress.stage !== stage) continue;
    result.here += 1;
    result[progress.status] += 1;
  }
  return result;
}

const ICON: Partial<Record<StepStatus, ReactNode>> = {
  done: <Check size={14} aria-hidden="true" />,
  active: <Play size={12} aria-hidden="true" />,
  waiting: <Pause size={12} aria-hidden="true" />,
  halted: <Square size={11} aria-hidden="true" />,
};

/** Past the longest poll back-off, so a quiet but healthy list never reads as stale. */
const STALE_AFTER_MS = 60_000;

interface Props {
  stages: Stage[];
  items: IncidentListItem[];
  runner: PipelineRunner;
  filter: number | null;
  onFilter: (stage: number | null) => void;
  onJump: (step: 1 | 2 | 3) => void;
  /** Event logs by incident, as the Overview already loads them. */
  events: Record<string, IncidentEvent[]>;
  failedLogs: ReadonlySet<string>;
  loading: boolean;
  /** The incident list's last error; only whether there is one matters here. */
  error: unknown;
  syncedAt: number | null;
  now: number;
  onReview: (incidentId: string) => void;
}

/**
 * The six stages left to right. Stages 1-3 show this browser's walkthrough;
 * stages 4-6 count the incidents that are at each stage right now. Above the
 * track, the latest incident's progress; below it, the selected stage's
 * details, read from that incident's events.
 */
export function PipelineStepper({
  stages,
  items,
  runner,
  filter,
  onFilter,
  onJump,
  events,
  failedLogs,
  loading,
  error,
  syncedAt,
  now,
  onReview,
}: Props) {
  const { runId, submitted, total, busy, faultConfirmed } = runner;
  // Stages 1-3 open their details here; stages 4-6 are selected by filtering the runs.
  const [picked, setPicked] = useState<number | null>(null);
  const shown = picked ?? filter;
  const trackRef = useRef<HTMLOListElement>(null);

  const latest = latestIncident(items);
  const latestSteps = latest ? stepsFor(latest.state) : null;
  const latestProgress = latest ? progressOf(latest.state) : null;
  const doneCount = latestSteps ? latestSteps.filter((status) => status === 'done').length : 0;
  const stoppedHere = latestProgress && latestProgress.status === 'halted' ? latestProgress.stage : null;
  const firstLoad = loading && items.length === 0;
  const stale = syncedAt !== null && now - syncedAt > STALE_AFTER_MS;

  const walkthrough: { status: StepStatus; value: string; note: string }[] = [
    runId
      ? { status: 'done', value: 'Created', note: runId }
      : { status: busy === 'run' ? 'active' : 'upcoming', value: busy === 'run' ? 'Creating…' : 'Not started', note: 'For document-demo' },
    !runId
      ? { status: 'upcoming', value: 'Locked', note: 'Terminal only' }
      : faultConfirmed
        ? // The console never sees the terminal command; this is the person's word.
          { status: 'done', value: 'Marked as run', note: 'By you, not checked by the console' }
        : { status: 'queued', value: 'Your turn', note: 'Run it in your terminal' },
    submitted >= total
      ? { status: 'done', value: `${total}/${total} sent`, note: 'Requests failed as expected' }
      : {
          status: busy === 'requests' ? 'active' : runId ? 'queued' : 'upcoming',
          value: `${submitted}/${total} sent`,
          note: !runId ? 'Locked' : faultConfirmed ? 'Ready to send' : 'After step 2',
        },
  ];

  const select = (index: number, stageN: number) => {
    if (index < 3) {
      setPicked(picked === stageN ? null : stageN);
    } else {
      setPicked(null);
      onFilter(filter === stageN ? null : stageN);
    }
  };

  // Left and right move between the stages, as in a toolbar.
  const onTrackKey = (event: KeyboardEvent<HTMLOListElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...(trackRef.current?.querySelectorAll<HTMLButtonElement>('.stage-button') ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : event.key === 'ArrowLeft' ? Math.max(0, at - 1) : Math.min(buttons.length - 1, at + 1);
    buttons[next].focus();
    buttons[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  let summary: ReactNode;
  if (firstLoad) {
    summary = <span className="pipe-summary-text">Loading the latest run…</span>;
  } else if (error && items.length === 0) {
    summary = (
      <span className="pipe-summary-text pipe-error" role="alert">
        <CloudOff size={14} aria-hidden="true" /> Could not load incidents, so stages 4–6 are empty. The list retries on its own.
      </span>
    );
  } else if (!latest || !latestSteps || !latestProgress) {
    summary = <span className="pipe-summary-text">No incident yet. Start with stage 1 in the runner below.</span>;
  } else {
    const stage = stages[latestProgress.stage - 1];
    summary = (
      <>
        <span className="pipe-summary-text">
          Latest run{' '}
          <a href={paths.pipeline(latest.incident_id)}>
            <code>{latest.incident_id}</code>
          </a>
          : {stoppedHere ? 'stopped at' : 'at'} stage {latestProgress.stage}, {stage.label} ({STATE_META[latest.state].label})
        </span>
        <span
          className={`pipe-bar${stoppedHere ? ' stopped' : ''}`}
          role="progressbar"
          aria-label="Latest run progress"
          aria-valuemin={0}
          aria-valuemax={stages.length}
          aria-valuenow={doneCount}
          aria-valuetext={`${doneCount} of ${stages.length} stages done`}
        >
          <motion.i initial={false} animate={{ scaleX: doneCount / stages.length }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} />
        </span>
        <span className="pipe-count">
          {doneCount}/{stages.length}
        </span>
      </>
    );
  }

  return (
    <section className="stepper" aria-labelledby="stepper-heading">
      <header className="stepper-head">
        <h2 id="stepper-heading">Recovery pipeline</h2>
        <p>Select a stage to see its events; stages 4–6 also filter the runs below.</p>
      </header>
      <div className="pipe-summary" aria-live="polite">
        {summary}
        {stale && !(error && items.length === 0) && (
          <span className="pipe-stale">
            <AlertTriangle size={13} aria-hidden="true" /> Last refreshed {formatSpan(now - (syncedAt ?? now))} ago; this may be out of date.
          </span>
        )}
      </div>
      {/* Arrow keys move focus between the stage buttons inside; the list itself is not a control. */}
      <ol className="stepper-track" ref={trackRef} onKeyDown={onTrackKey}>
        {stages.map((stage, index) => {
          let status: StepStatus;
          let value: ReactNode;
          let note: ReactNode;
          let label: string | undefined;

          if (index < 3) {
            ({ status, value, note } = walkthrough[index]);
            label = `Stage ${stage.n}, ${stage.label}: ${value as string}. Show details`;
          } else if (firstLoad) {
            status = 'upcoming';
            value = <span className="kpi-skeleton" aria-hidden="true" />;
            note = 'Loading';
            label = `Stage ${stage.n}: ${stage.label}, loading`;
          } else {
            const t = tally(items, stage.n);
            status = t.waiting ? 'waiting' : t.active ? 'active' : t.halted && t.here === t.halted ? 'halted' : t.here ? (t.done === t.here ? 'done' : 'queued') : 'upcoming';
            value = (
              <>
                <b className="stage-count">{t.here}</b> {t.here === 1 ? 'incident' : 'incidents'}
              </>
            );
            const parts: string[] = [];
            if (t.waiting) parts.push(`${t.waiting} waiting`);
            if (t.active) parts.push(`${t.active} running`);
            if (t.queued) parts.push(`${t.queued} queued`);
            if (t.done) parts.push(`${t.done} recovered`);
            if (t.partial) parts.push(`${t.partial} partial`);
            if (t.halted) parts.push(`${t.halted} stopped`);
            note = parts.join(', ') || 'None here now';
          }
          const selected = shown === stage.n;
          const latestHere = latestProgress?.stage === stage.n;
          // A connector fills once the latest run has passed the stage before it.
          const linkFilled = latestSteps ? latestSteps[index] === 'done' : index < 3 && walkthrough[index].status === 'done';

          return (
            <li key={stage.key} className={`stage status-${status}${selected ? ' selected' : ''}${latestHere ? ' latest' : ''}`}>
              <button
                type="button"
                className="stage-button"
                onClick={() => select(index, stage.n)}
                aria-pressed={selected}
                aria-controls={selected ? 'pipe-detail' : undefined}
                aria-label={label}
              >
                <span className="stage-top">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={status}
                      className="stage-n"
                      aria-hidden="true"
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.6, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                    >
                      {ICON[status] ?? (index === 1 ? <Terminal size={12} /> : stage.n)}
                    </motion.span>
                  </AnimatePresence>
                  <span className="stage-label">
                    <span className="visually-hidden">Stage {stage.n}: </span>
                    {stage.label}
                  </span>
                </span>
                <span className="stage-value">{value}</span>
                <span className="stage-note">{note}</span>
                {latestHere && latestProgress && (
                  <span className={`stage-latest tone-${latestProgress.status}`}>
                    Latest run {latestProgress.status === 'done' ? 'finished here' : `${STATUS_WORD[latestProgress.status]} here`}
                  </span>
                )}
              </button>
              {index < stages.length - 1 && (
                <span className={`stage-link${linkFilled ? ' filled' : ''}`} aria-hidden="true">
                  <i />
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <AnimatePresence initial={false}>
        {shown !== null && (
          <motion.div
            key="detail"
            className="pipe-detail-wrap"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <StageDetailPanel
              stage={stages[shown - 1]}
              stages={stages}
              walkthrough={shown <= 3 ? walkthrough[shown - 1] : null}
              latest={latest}
              latestStatus={latestSteps ? latestSteps[shown - 1] : null}
              events={latest ? events[latest.incident_id] : undefined}
              logFailed={latest ? failedLogs.has(latest.incident_id) : false}
              hereCount={shown > 3 ? tally(items, shown).here : null}
              now={now}
              onJump={onJump}
              onReview={onReview}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

interface DetailProps {
  stage: Stage;
  stages: Stage[];
  walkthrough: { status: StepStatus; value: string; note: string } | null;
  latest: IncidentListItem | null;
  latestStatus: StepStatus | null;
  events: IncidentEvent[] | undefined;
  logFailed: boolean;
  hereCount: number | null;
  now: number;
  onJump: (step: 1 | 2 | 3) => void;
  onReview: (incidentId: string) => void;
}

function StageDetailPanel({ stage, stages, walkthrough, latest, latestStatus, events, logFailed, hereCount, now, onJump, onReview }: DetailProps) {
  const finished = latestStatus === 'done' || latestStatus === 'halted' || latestStatus === 'partial';
  const detail = stageDetail(events, stage.n, finished);
  const before = stage.n > 1 ? stages[stage.n - 2] : null;
  const recorded = stage.n >= 3;
  const runningFor = detail.startedAt && !detail.finishedAt && latestStatus && latestStatus !== 'upcoming' ? now - Date.parse(detail.startedAt) : null;
  const duration =
    detail.startedAt && detail.finishedAt ? Date.parse(detail.finishedAt) - Date.parse(detail.startedAt) : runningFor;

  return (
    <section id="pipe-detail" className="pipe-detail" aria-labelledby="pipe-detail-heading">
      <header className="pipe-detail-head">
        <h3 id="pipe-detail-heading">
          Stage {stage.n}: {stage.label}
        </h3>
        {hereCount !== null && (
          <span className="pipe-detail-count">
            {hereCount} {hereCount === 1 ? 'incident' : 'incidents'} here now; the runs below are filtered to them
          </span>
        )}
      </header>

      <dl className="pipe-facts">
        {walkthrough && (
          <div>
            <dt>Your run</dt>
            <dd>
              {walkthrough.value}
              {walkthrough.note ? `, ${walkthrough.note}` : ''}
            </dd>
          </div>
        )}
        {recorded && latest && (
          <div>
            <dt>Latest run</dt>
            <dd>{latestStatus ? STATUS_WORD[latestStatus] : '—'}</dd>
          </div>
        )}
        <div>
          <dt>Depends on</dt>
          <dd>{before ? `Stage ${before.n}: ${before.label}` : 'Nothing; this is where a run starts'}</dd>
        </div>
        {recorded && latest && (
          <>
            <div>
              <dt>Started</dt>
              <dd>{detail.startedAt ? <time dateTime={detail.startedAt}>{formatShortDateTime(detail.startedAt)}</time> : '—'}</dd>
            </div>
            <div>
              <dt>Finished</dt>
              <dd>
                {detail.finishedAt ? (
                  <time dateTime={detail.finishedAt}>{formatShortDateTime(detail.finishedAt)}</time>
                ) : runningFor !== null ? (
                  'Not yet'
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div>
              <dt>{runningFor !== null ? 'Running for' : 'Duration'}</dt>
              <dd>{duration !== null ? formatSpan(duration) : '—'}</dd>
            </div>
          </>
        )}
        {detail.facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>

      {detail.errors.length > 0 && (
        <ul className="pipe-errors" aria-label="Errors in this stage">
          {detail.errors.map((message) => (
            <li key={message}>
              <AlertTriangle size={14} aria-hidden="true" /> {message}
            </li>
          ))}
        </ul>
      )}

      {!recorded ? (
        <p className="pipe-detail-note">
          {stage.n === 1
            ? 'The API records nothing until requests fail, so this stage shows only what this browser did.'
            : 'The fault is injected from a terminal on purpose. The console cannot see it, so this shows only what you marked.'}
        </p>
      ) : !latest ? (
        <p className="pipe-detail-note">No incident has been recorded yet.</p>
      ) : logFailed ? (
        <p className="pipe-detail-note" role="alert">
          The latest run's event log did not load, so its timings and log are missing. It retries with the next refresh.
        </p>
      ) : !events ? (
        <p className="pipe-detail-note">Loading the latest run's events…</p>
      ) : detail.events.length === 0 ? (
        <p className="pipe-detail-note">The latest run has no events at this stage yet.</p>
      ) : (
        <ol className="pipe-log" aria-label={`Events of the latest run at stage ${stage.n}`}>
          {detail.events.map((event) => (
            <li key={event.event_id}>
              <time dateTime={event.occurred_at}>{formatTime(event.occurred_at)}</time>
              <span>{eventLabel(event.type)}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="pipe-actions">
        {stage.n <= 3 && (
          <button type="button" className="button small" onClick={() => onJump(stage.n as 1 | 2 | 3)}>
            Go to step {stage.n} in the runner
          </button>
        )}
        {stage.n === 5 && latest?.state === 'awaiting_approval' && (
          <button type="button" className="button primary small" onClick={() => onReview(latest.incident_id)}>
            Review plan
          </button>
        )}
        {recorded && latest && (
          <a className="button small" href={paths.pipeline(latest.incident_id)}>
            Open the latest run <ExternalLink size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </section>
  );
}
