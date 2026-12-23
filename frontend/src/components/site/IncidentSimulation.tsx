/**
 * The landing page's worked example: one incident, start to finish.
 *
 * ILLUSTRATIVE DATA -- this never calls the API. The request IDs, evidence
 * lines and timings are a scripted replay of what the fixture-mode demo
 * produces, slowed down enough to read. It pauses at the plan and waits for
 * the visitor to approve or reject, because that pause is the product.
 *
 * After an approval it walks the executor's real sequence (roll back, run the
 * canary, replay the named requests) and ends on a receipt the visitor can
 * open. The receipt is a fixed sample in the shape of the repository's
 * Receipt schema; see SampleReceipt.tsx.
 */

import { AnimatePresence, motion, useInView } from 'motion/react';
import { Check, ChevronDown, FileJson, LoaderCircle, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { EASE_OUT, itemVariants, revealVariants, usePrefersReducedMotion } from '../../motion';
import { ApprovalCard, ApprovalCardHeader } from '../ui/ApprovalCard';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { ReceiptTable } from '../ui/ReceiptTable';
import { StatusPill } from '../ui/StatusPill';
import type { PillTone } from '../ui/StatusPill';
import { SIM_INCIDENT_ID, SIM_PLAN_DIGEST, SampleReceipt } from './SampleReceipt';

export type Phase =
  | 'failing'
  | 'investigating'
  | 'awaiting'
  | 'applying'
  | 'canary'
  | 'replaying'
  | 'recovered'
  | 'rejected'
  | 'expired'
  | 'refused';

const REQUESTS = ['invoice-a', 'invoice-b', 'invoice-c'];

export const EVIDENCE = [
  { source: 'Error log', finding: 'Access denied writing to results-quarantine' },
  { source: 'Deployment', finding: 'Alias “live” moved from version 6 to version 7' },
  { source: 'Configuration', finding: 'RESULTS_TABLE changed in version 7' },
  { source: 'Permissions', finding: 'Execution role is unchanged' },
];

/** What the executor does after an approval, in order. Each step is its own phase. */
const RECOVERY: { phase: Phase; running: string; done: string; wait: number }[] = [
  { phase: 'applying', running: 'Moving alias “live” to version 6…', done: 'Alias “live” points to version 6', wait: 1100 },
  { phase: 'canary', running: 'Sending a canary request…', done: 'Canary request succeeded', wait: 1300 },
  { phase: 'replaying', running: 'Replaying 3 approved requests…', done: 'Replayed 3 of 3 requests', wait: 1200 },
];

const STAGES: { label: string; phases: Phase[] }[] = [
  { label: 'Detect', phases: ['failing'] },
  { label: 'Investigate', phases: ['investigating'] },
  { label: 'Decide', phases: ['awaiting'] },
  { label: 'Verify', phases: ['applying', 'canary', 'replaying', 'recovered', 'rejected', 'expired', 'refused'] },
];

const STATUS: Record<Phase, { label: string; tone: PillTone }> = {
  failing: { label: 'Detected', tone: 'attention' },
  investigating: { label: 'Investigating', tone: 'progress' },
  awaiting: { label: 'Awaiting approval', tone: 'awaiting' },
  applying: { label: 'Applying rollback', tone: 'progress' },
  canary: { label: 'Running canary', tone: 'progress' },
  replaying: { label: 'Replaying requests', tone: 'progress' },
  recovered: { label: 'Receipt generated', tone: 'recovered' },
  rejected: { label: 'Rejected', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'awaiting' },
  refused: { label: 'Refused', tone: 'attention' },
};

/** Read out by screen readers when the step changes; the panels themselves swap silently. */
const ANNOUNCEMENT: Record<Phase, string> = {
  failing: 'Requests are failing.',
  investigating: 'Investigating. Collecting evidence.',
  awaiting: 'A plan is ready. Waiting for your decision. Nothing has changed yet.',
  applying: 'Applying the approved rollback.',
  canary: 'Rollback applied. Running the canary request.',
  replaying: 'Canary passed. Replaying the 3 approved requests.',
  recovered: 'Recovered. 3 of 3 requests completed, none unresolved.',
  rejected: 'Rejected. Nothing was changed.',
  expired: 'The plan expired. Nothing was changed.',
  refused: 'The approval was refused because the plan had expired. Nothing was changed.',
};

const OUTCOME: Record<'recovered' | 'rejected' | 'expired' | 'refused', { label: string; result: string; detail: string }> = {
  recovered: {
    label: 'Receipt generated',
    result: 'Recovered. 3 of 3 requests completed, none unresolved.',
    detail: 'The receipt records who approved, what changed, and the result for each request.',
  },
  rejected: {
    label: 'Decision recorded',
    result: 'Rejected. Nothing was changed.',
    detail: 'The alias still points to version 7 and the incident stays open for another investigation.',
  },
  expired: {
    label: 'Plan expired',
    result: 'Nobody decided in ten minutes. Nothing was changed.',
    detail: 'An approval is only good for the evidence it was based on, so an old plan cannot be approved late.',
  },
  refused: {
    label: 'Approval refused',
    result: 'Refused: the plan had expired. Nothing was changed.',
    detail: 'The approval arrived after the ten-minute lifetime, so it was refused before anything was touched. Investigate again to get a fresh plan.',
  },
};

/** What the state switcher can jump to. Each one is a state the real product reaches. */
export const SHOWCASE = [
  { key: 'processing', label: 'Processing' },
  { key: 'awaiting', label: 'Awaiting approval' },
  { key: 'expired', label: 'Expired' },
  { key: 'refused', label: 'Refused' },
] as const;
type Showcase = (typeof SHOWCASE)[number]['key'];

function showcaseOf(phase: Phase): Showcase | null {
  if (phase === 'failing' || phase === 'investigating') return 'processing';
  if (phase === 'awaiting' || phase === 'expired' || phase === 'refused') return phase;
  return null;
}

export interface SimulationState {
  phase: Phase;
  secondsLeft: number;
  /** How many of the three requests have failed so far. */
  failed: number;
  /** How many evidence findings have been collected so far. */
  evidence: number;
}

const PLAN_LIFETIME_SECONDS = 600;

type RequestState = 'ok' | 'failed' | 'pending';

/** The three affected requests and where each one stands. Fixed columns: a status changing moves nothing. */
function RequestTable({ state, replaying }: { state: (index: number) => RequestState; replaying: boolean }) {
  return (
    <ReceiptTable
      label="Affected requests"
      rows={REQUESTS.map((id, index) => ({ id, state: state(index) }))}
      rowKey={(row) => row.id}
      minWidth={260}
      columns={[
        { key: 'id', header: 'Request ID', width: '55%', mono: true, cell: (row) => row.id },
        {
          key: 'status',
          header: 'Status',
          cell: (row) =>
            row.state === 'ok' ? (
              <StatusPill tone="recovered">Completed</StatusPill>
            ) : row.state === 'failed' ? (
              <StatusPill tone="attention">Failed</StatusPill>
            ) : (
              <StatusPill tone="progress" icon={LoaderCircle}>
                {replaying ? 'Replaying' : 'Processing'}
              </StatusPill>
            ),
        },
      ]}
    />
  );
}

/** Sent on window by the landing page's "Play the example" button: play the example from the first failure. */
export const PLAY_DEMO_EVENT = 'incidentpilot:play-demo';

/** `onStateChange` lets a surrounding frame (the landing preview) show the same state as the simulation. */
export function IncidentSimulation({ onStateChange }: { onStateChange?: (state: SimulationState) => void } = {}) {
  const container = useRef<HTMLDivElement>(null);
  const inView = useInView(container, { once: true, amount: 0.4 });
  const reduceMotion = usePrefersReducedMotion();
  // Latched: once the walkthrough has begun, scrolling away must not stall it
  // half way through a step.
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (inView) setStarted(true);
  }, [inView]);

  // The preview opens on the decision, the one frame that carries the point and in which every
  // figure agrees. "Processing" in the switcher, or Reset, plays the incident from the first failure.
  const [phase, setPhase] = useState<Phase>('awaiting');
  const [failed, setFailed] = useState(REQUESTS.length);
  const [evidence, setEvidence] = useState(EVIDENCE.length);
  const [secondsLeft, setSecondsLeft] = useState(PLAN_LIFETIME_SECONDS);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => {
    onStateChange?.({ phase, secondsLeft, failed, evidence });
  }, [onStateChange, phase, secondsLeft, failed, evidence]);

  // With reduced motion there is no timed build-up: open on the decision,
  // which is the one frame that carries the point.
  useEffect(() => {
    if (reduceMotion && phase === 'failing') {
      setFailed(REQUESTS.length);
      setEvidence(EVIDENCE.length);
      setPhase('awaiting');
    }
  }, [reduceMotion, phase]);

  useEffect(() => {
    if (!started || reduceMotion) return undefined;
    let timer: number | undefined;

    if (phase === 'failing') {
      timer = window.setTimeout(
        () => (failed < REQUESTS.length ? setFailed(failed + 1) : setPhase('investigating')),
        failed === 0 ? 900 : 520,
      );
    } else if (phase === 'investigating') {
      timer = window.setTimeout(
        () => (evidence < EVIDENCE.length ? setEvidence(evidence + 1) : setPhase('awaiting')),
        evidence === EVIDENCE.length ? 900 : 640,
      );
    } else {
      const step = RECOVERY.findIndex((item) => item.phase === phase);
      if (step >= 0) {
        timer = window.setTimeout(
          () => setPhase(step + 1 < RECOVERY.length ? RECOVERY[step + 1].phase : 'recovered'),
          RECOVERY[step].wait,
        );
      }
    }
    return () => window.clearTimeout(timer);
  }, [started, reduceMotion, phase, failed, evidence]);

  useEffect(() => {
    // The clock only runs once the visitor can see it.
    if (phase !== 'awaiting' || !started) return undefined;
    const timer = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase, started]);

  // Left alone for the full ten minutes, the plan expires, as a real one does.
  useEffect(() => {
    if (phase === 'awaiting' && secondsLeft === 0) setPhase('expired');
  }, [phase, secondsLeft]);

  // The button someone presses is removed along with its panel. Hold focus on
  // the simulation meanwhile, then hand it to the next action when it appears,
  // so keyboard users are not dropped back at the top of the page.
  const wantsFocus = useRef(false);
  const holdFocus = () => {
    wantsFocus.current = true;
    container.current?.focus({ preventScroll: true });
  };
  const takeFocus = (node: HTMLButtonElement | null) => {
    if (node && wantsFocus.current) {
      wantsFocus.current = false;
      node.focus({ preventScroll: true });
    }
  };

  const approve = () => {
    holdFocus();
    setPhase(reduceMotion ? 'recovered' : 'applying');
  };

  const reject = () => {
    holdFocus();
    setPhase('rejected');
  };

  const restart = () => {
    holdFocus();
    setFailed(0);
    setEvidence(0);
    setSecondsLeft(PLAN_LIFETIME_SECONDS);
    setReceiptOpen(false);
    setPhase('failing');
  };

  /** Jump straight to a state, so a visitor need not wait ten minutes to see an expiry. */
  const show = (key: Showcase) => {
    setStarted(true);
    setReceiptOpen(false);
    if (key === 'processing') {
      setFailed(0);
      setEvidence(0);
      setSecondsLeft(PLAN_LIFETIME_SECONDS);
      // With reduced motion there is no build-up to watch, so show the evidence being read.
      if (reduceMotion) {
        setFailed(REQUESTS.length);
        setEvidence(EVIDENCE.length);
        setPhase('investigating');
      } else {
        setPhase('failing');
      }
      return;
    }
    setFailed(REQUESTS.length);
    setEvidence(EVIDENCE.length);
    setSecondsLeft(key === 'awaiting' ? PLAN_LIFETIME_SECONDS : 0);
    setPhase(key);
  };
  // "Play the example" on the landing page plays the incident from the first failure.
  const showRef = useRef(show);
  const reduceMotionRef = useRef(reduceMotion);
  useEffect(() => {
    showRef.current = show;
    reduceMotionRef.current = reduceMotion;
  });
  useEffect(() => {
    // With reduced motion there is no build-up to watch, so open on the plan instead.
    const play = () => showRef.current(reduceMotionRef.current ? 'awaiting' : 'processing');
    window.addEventListener(PLAY_DEMO_EVENT, play);
    return () => window.removeEventListener(PLAY_DEMO_EVENT, play);
  }, []);

  const current = showcaseOf(phase);
  const hasPlan = phase !== 'failing' && phase !== 'investigating';
  const idNode = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <code className="font-mono text-xs text-ink-muted" translate="no">
        {SIM_INCIDENT_ID}
      </code>
      {hasPlan && (
        <span
          className="rounded-control border border-line bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-muted"
          title={`Plan fingerprint ${SIM_PLAN_DIGEST}`}
        >
          <span className="sr-only">Plan fingerprint </span>
          {SIM_PLAN_DIGEST.slice(0, 15)}…
        </span>
      )}
    </span>
  );

  const stageIndex = STAGES.findIndex((stage) => stage.phases.includes(phase));
  const status = STATUS[phase];
  const recoveryStep = RECOVERY.findIndex((item) => item.phase === phase);
  const requestsRecovered = phase === 'recovered';
  const requestsReplaying = phase === 'replaying';
  const requestState = (index: number): RequestState =>
    requestsRecovered ? 'ok' : requestsReplaying ? 'pending' : index < failed ? 'failed' : 'pending';
  const panel =
    phase === 'failing' || phase === 'investigating' ? 'evidence' : recoveryStep >= 0 ? 'applying' : phase;

  return (
    <div className="flex flex-col gap-3" ref={container} role="group" aria-label="Example incident, simulated" tabIndex={-1}>
      <p className="sr-only" role="status">
        {started || reduceMotion ? ANNOUNCEMENT[phase] : ''}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <span id="sim-switcher-label" className="text-xs font-medium text-ink-muted">
          Show a state
        </span>
        <div role="group" aria-labelledby="sim-switcher-label" className="flex flex-wrap gap-1.5">
          {SHOWCASE.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={current === item.key}
              onClick={() => show(item.key)}
              className="cursor-pointer rounded-control border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-muted hover:border-line-strong hover:text-ink aria-pressed:border-brand-line aria-pressed:bg-brand-soft aria-pressed:text-brand-strong"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0" aria-label="Progress">
        {STAGES.map((stage, index) => (
          <li
            key={stage.label}
            className={cx('text-xs', index === stageIndex ? 'font-semibold text-ink' : index < stageIndex ? 'text-ink-muted' : 'text-ink-faint')}
            aria-current={index === stageIndex ? 'step' : undefined}
          >
            <span className="mb-1.5 block h-0.5 overflow-hidden rounded-full bg-line">
              {index <= stageIndex && (
                <motion.span
                  className="block h-full bg-brand"
                  // Width, not a transform, so the bar grows from empty to
                  // full. With reduced motion it is simply shown full.
                  initial={reduceMotion ? false : { width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
                />
              )}
            </span>
            {stage.label}
          </li>
        ))}
      </ol>

      {/* The stage keeps its place: panels swap in it, and the page below does not jump. */}
      <div className="sim-stage">
        <AnimatePresence mode="wait" initial={false}>
          {panel === 'awaiting' ? (
            <motion.div key="awaiting" variants={itemVariants} initial="initial" animate="animate" exit="exit">
              <ApprovalCard
                example
                headingLevel="h3"
                incidentId={SIM_INCIDENT_ID}
                idNode={idNode}
                title="Document processor is failing after version 7"
                summary="Cause: version 7 writes to a table the service cannot access. Permissions did not change."
                evidence={EVIDENCE.map((item) => ({ label: item.source, value: item.finding }))}
                diffs={[
                  {
                    label: 'alias “live”',
                    from: 'v7',
                    to: 'v6',
                    note: 'then replay the 3 failed requests',
                  },
                ]}
                requests={<RequestTable state={requestState} replaying={false} />}
                secondsLeft={secondsLeft}
                onApprove={approve}
                onReject={reject}
                approveRef={takeFocus}
                footer={
                  <>
                    <b className="font-semibold text-ink">Waiting for your decision.</b> Nothing has changed yet.
                  </>
                }
              />
            </motion.div>
          ) : (
            <motion.article
              key={panel}
              className="rounded-card border border-line bg-surface text-ink shadow-card"
              variants={itemVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <ApprovalCardHeader incidentId={SIM_INCIDENT_ID} idNode={idNode} status={{ tone: status.tone, label: status.label }} example />
              <div className="flex flex-col gap-4 px-4 py-4">
                <h3 className="text-base font-semibold text-ink">Document processor is failing after version 7</h3>
                <RequestTable state={requestState} replaying={requestsReplaying} />

                {panel === 'evidence' && (
                  <div>
                    <p className="m-0 mb-1.5 text-xs font-medium text-ink-muted">Evidence collected</p>
                    {evidence === 0 ? (
                      <p className="m-0 text-sm text-ink-muted">
                        {phase === 'failing' ? 'Watching requests…' : 'Reading logs, deployment history and configuration…'}
                      </p>
                    ) : (
                      <dl className="m-0 divide-y divide-line rounded-control border border-line">
                        <AnimatePresence initial={false}>
                          {EVIDENCE.slice(0, evidence).map((item) => (
                            <motion.div
                              key={item.source}
                              className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 px-3 py-1.5 text-[13px]"
                              variants={itemVariants}
                              initial="initial"
                              animate="animate"
                              layout
                            >
                              <dt className="text-ink-muted">{item.source}</dt>
                              <dd className="m-0 text-ink">{item.finding}</dd>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      </dl>
                    )}
                  </div>
                )}

                {panel === 'applying' && (
                  <div>
                    <p className="m-0 mb-1.5 text-xs font-medium text-ink-muted">Applying the approved plan</p>
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
                      {RECOVERY.map((step, index) => (
                        <li
                          key={step.phase}
                          className={cx('flex items-center gap-2', index > recoveryStep && 'text-ink-faint')}
                        >
                          {index < recoveryStep ? (
                            <Check size={14} aria-hidden="true" className="text-green-mark" />
                          ) : index === recoveryStep ? (
                            <LoaderCircle size={14} aria-hidden="true" className="text-blue-mark motion-safe:animate-spin" />
                          ) : (
                            <span aria-hidden="true" className="size-3.5 rounded-full border border-line-strong" />
                          )}
                          {index === recoveryStep ? step.running : step.done}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 mb-0 text-xs text-ink-muted">
                      Only the executor acts here, and only on the plan you approved.
                    </p>
                  </div>
                )}

                {(panel === 'recovered' || panel === 'rejected' || panel === 'expired' || panel === 'refused') && (
                  <div>
                    <p className="m-0 mb-1.5 text-xs font-medium text-ink-muted">{OUTCOME[panel].label}</p>
                    <p className="m-0 text-sm font-semibold text-ink">{OUTCOME[panel].result}</p>
                    <p className="mt-1 mb-0 text-sm text-ink-muted">{OUTCOME[panel].detail}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {panel === 'recovered' && (
                        <Button
                          icon={<FileJson size={15} aria-hidden="true" />}
                          onClick={() => setReceiptOpen((open) => !open)}
                          aria-expanded={receiptOpen}
                          aria-controls="sim-receipt"
                          ref={takeFocus}
                        >
                          {receiptOpen ? 'Hide sample receipt' : 'View sample receipt'}
                          <ChevronDown
                            size={15}
                            aria-hidden="true"
                            className={cx('transition-transform', receiptOpen && 'rotate-180')}
                          />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        icon={<RotateCcw size={14} aria-hidden="true" />}
                        onClick={restart}
                        ref={panel === 'recovered' ? undefined : takeFocus}
                      >
                        Reset simulation
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </motion.article>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {panel === 'recovered' && receiptOpen && (
          <motion.div
            key="receipt"
            id="sim-receipt"
            variants={revealVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <SampleReceipt />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
