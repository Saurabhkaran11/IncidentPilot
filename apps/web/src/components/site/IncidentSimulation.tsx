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
import { Check, ChevronDown, CircleAlert, FileJson, LoaderCircle, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { DURATION, EASE_OUT, itemVariants, revealVariants, usePrefersReducedMotion } from '../../motion';
import { Button } from '../Button';
import { SampleReceipt } from './SampleReceipt';

type Phase =
  | 'failing'
  | 'investigating'
  | 'awaiting'
  | 'applying'
  | 'canary'
  | 'replaying'
  | 'recovered'
  | 'rejected'
  | 'expired';

const REQUESTS = ['invoice-a', 'invoice-b', 'invoice-c'];

const EVIDENCE = [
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
  { label: 'Verify', phases: ['applying', 'canary', 'replaying', 'recovered', 'rejected', 'expired'] },
];

const STATUS: Record<Phase, { label: string; tone: 'bad' | 'busy' | 'pending' | 'good' | 'neutral' }> = {
  failing: { label: 'Detected', tone: 'bad' },
  investigating: { label: 'Investigating', tone: 'busy' },
  awaiting: { label: 'Awaiting approval', tone: 'pending' },
  applying: { label: 'Applying rollback', tone: 'busy' },
  canary: { label: 'Running canary', tone: 'busy' },
  replaying: { label: 'Replaying requests', tone: 'busy' },
  recovered: { label: 'Receipt generated', tone: 'good' },
  rejected: { label: 'Rejected', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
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
};

const OUTCOME: Record<'recovered' | 'rejected' | 'expired', { label: string; result: string; detail: string }> = {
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
};

const PLAN_LIFETIME_SECONDS = 600;

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function IncidentSimulation() {
  const container = useRef<HTMLDivElement>(null);
  const inView = useInView(container, { once: true, amount: 0.4 });
  const reduceMotion = usePrefersReducedMotion();
  // Latched: once the walkthrough has begun, scrolling away must not stall it
  // half way through a step.
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (inView) setStarted(true);
  }, [inView]);

  const [phase, setPhase] = useState<Phase>('failing');
  const [failed, setFailed] = useState(0);
  const [evidence, setEvidence] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(PLAN_LIFETIME_SECONDS);
  const [receiptOpen, setReceiptOpen] = useState(false);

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
    if (phase !== 'awaiting') return undefined;
    const timer = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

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

  const stageIndex = STAGES.findIndex((stage) => stage.phases.includes(phase));
  const status = STATUS[phase];
  const recoveryStep = RECOVERY.findIndex((item) => item.phase === phase);
  const requestsRecovered = phase === 'recovered';
  const requestsReplaying = phase === 'replaying';
  const panel =
    phase === 'failing' || phase === 'investigating' ? 'evidence' : recoveryStep >= 0 ? 'applying' : phase;

  return (
    <div className="sim" ref={container} role="group" aria-label="Example incident, simulated" tabIndex={-1}>
      <p className="visually-hidden" role="status">
        {started || reduceMotion ? ANNOUNCEMENT[phase] : ''}
      </p>
      <header className="sim-head">
        <div>
          <p className="sim-title">Document processor</p>
          <p className="sim-sub">Example incident, simulated</p>
        </div>
        <span className={`badge tone-${status.tone}`}>
          <span className="dot" aria-hidden="true" />
          {status.label}
        </span>
      </header>

      <ol className="sim-rail" aria-label="Progress">
        {STAGES.map((stage, index) => (
          <li
            key={stage.label}
            className={index < stageIndex ? 'done' : index === stageIndex ? 'current' : undefined}
            aria-current={index === stageIndex ? 'step' : undefined}
          >
            <span className="sim-rail-track">
              {index <= stageIndex && (
                <motion.span
                  className="sim-rail-fill"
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

      <ul className="sim-requests" aria-label="Affected requests">
        {REQUESTS.map((request, index) => {
          const state = requestsRecovered ? 'ok' : requestsReplaying ? 'pending' : index < failed ? 'failed' : 'pending';
          return (
            <li key={request} className={state}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={state}
                  className="sim-request-icon"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ duration: DURATION.fast }}
                >
                  {state === 'ok' ? (
                    <Check size={13} aria-hidden="true" />
                  ) : state === 'failed' ? (
                    <CircleAlert size={13} aria-hidden="true" />
                  ) : (
                    <LoaderCircle size={13} className="spin" aria-hidden="true" />
                  )}
                </motion.span>
              </AnimatePresence>
              <code>{request}</code>
              <span className="sim-request-state">
                {state === 'ok' ? 'Completed' : state === 'failed' ? 'Failed' : requestsReplaying ? 'Replaying' : 'Processing'}
              </span>
            </li>
          );
        })}
      </ul>

      {/* The stage keeps a minimum height so the card does not jump between
          steps; once the visitor opens the receipt they asked for the change. */}
      <div className={`sim-stage${receiptOpen ? ' fit' : ''}`}>
        <AnimatePresence mode="wait" initial={false}>
          {panel === 'evidence' && (
            <motion.div key="evidence" className="sim-panel" variants={itemVariants} initial="initial" animate="animate" exit="exit">
              <p className="sim-label">Evidence collected</p>
              {evidence === 0 ? (
                <p className="sim-quiet">
                  {phase === 'failing' ? 'Watching requests…' : 'Reading logs, deployment history and configuration…'}
                </p>
              ) : (
                <ul className="sim-evidence">
                  <AnimatePresence initial={false}>
                    {EVIDENCE.slice(0, evidence).map((item) => (
                      <motion.li key={item.source} variants={itemVariants} initial="initial" animate="animate" layout>
                        <span>{item.source}</span>
                        {item.finding}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </motion.div>
          )}

          {panel === 'awaiting' && (
            <motion.div key="awaiting" className="sim-panel" variants={itemVariants} initial="initial" animate="animate" exit="exit">
              <p className="sim-label">Proposed plan</p>
              <p className="sim-plan">
                Roll alias “live” back from <span className="ver ver-from">version 7</span> to{' '}
                <span className="ver ver-to">version 6</span>, then replay the 3 failed requests.
              </p>
              <p className="sim-cause">
                Cause: version 7 writes to a table the service cannot access. Permissions did not change.
              </p>
              <div className="sim-actions">
                <Button variant="primary" onClick={approve} ref={takeFocus}>
                  Approve this plan
                </Button>
                <Button onClick={reject}>Reject</Button>
                <span className="sim-expiry">
                  Expires in <b>{formatClock(secondsLeft)}</b>
                  {/* The same time, drawn: the bar empties as the plan runs out. */}
                  <span className="sim-expiry-bar" aria-hidden="true">
                    <i style={{ transform: `scaleX(${secondsLeft / PLAN_LIFETIME_SECONDS})` }} />
                  </span>
                </span>
              </div>
              <p className="sim-waiting">Waiting for your decision. Nothing has changed yet.</p>
            </motion.div>
          )}

          {panel === 'applying' && (
            <motion.div key="applying" className="sim-panel" variants={itemVariants} initial="initial" animate="animate" exit="exit">
              <p className="sim-label">Applying the approved plan</p>
              <ul className="sim-checks">
                {RECOVERY.map((step, index) => (
                  <li
                    key={step.phase}
                    className={index < recoveryStep ? 'done' : index === recoveryStep ? 'running' : undefined}
                  >
                    {index < recoveryStep ? (
                      <Check size={14} aria-hidden="true" />
                    ) : index === recoveryStep ? (
                      <LoaderCircle size={14} className="spin" aria-hidden="true" />
                    ) : (
                      <span className="sim-check-empty" aria-hidden="true" />
                    )}
                    {index === recoveryStep ? step.running : step.done}
                  </li>
                ))}
              </ul>
              <p className="sim-quiet sim-note">Only the executor acts here, and only on the plan you approved.</p>
            </motion.div>
          )}

          {(panel === 'recovered' || panel === 'rejected' || panel === 'expired') && (
            <motion.div key={panel} className="sim-panel" variants={itemVariants} initial="initial" animate="animate" exit="exit">
              <p className="sim-label">{OUTCOME[panel].label}</p>
              <p className="sim-plan">{OUTCOME[panel].result}</p>
              <p className="sim-cause">{OUTCOME[panel].detail}</p>
              <div className="sim-actions">
                {panel === 'recovered' && (
                  <Button
                    icon={<FileJson size={15} aria-hidden="true" />}
                    onClick={() => setReceiptOpen((open) => !open)}
                    aria-expanded={receiptOpen}
                    aria-controls="sim-receipt"
                    ref={takeFocus}
                  >
                    {receiptOpen ? 'Hide sample receipt' : 'View sample receipt'}
                    <ChevronDown size={15} aria-hidden="true" className={`sim-chevron${receiptOpen ? ' open' : ''}`} />
                  </Button>
                )}
                <button
                  type="button"
                  className="sim-reset"
                  onClick={restart}
                  ref={panel === 'recovered' ? undefined : takeFocus}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Reset simulation
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {panel === 'recovered' && receiptOpen && (
          <motion.div
            key="receipt"
            id="sim-receipt"
            className="sim-drawer"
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
