import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ApiError, api, newIdempotencyKey } from '../api';
import type { Capabilities } from '../types';

const FIXTURES = ['invoice-example-a', 'invoice-example-b', 'invoice-example-c'];

/** The virtualenv's interpreter lives in a different folder on Windows. */
const PYTHON = navigator.userAgent.includes('Windows') ? '.venv/Scripts/python' : '.venv/bin/python';

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Clipboard blocked: the command stays selectable in the block above. */
    }
  };

  return (
    <button type="button" className="button small copy-button" onClick={() => void copy()}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? 'copied' : 'copy'}
          className="copy-button-label"
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
          transition={{ duration: 0.1 }}
        >
          {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy command'}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export interface DemoRunState {
  runId: string | null;
  submitted: number;
  /**
   * The person says they ran the step 2 terminal command. The console cannot
   * see the alias, so this is their word, and the page says so.
   */
  faultConfirmed: boolean;
  setRunId: (runId: string) => void;
  countSubmitted: () => void;
  setFaultConfirmed: (value: boolean) => void;
  keyFor: (scope: string) => string;
  reset: () => void;
}

const DEMO_STORAGE_KEY = 'incidentpilot.demo-run';

interface StoredDemoRun {
  runId: string | null;
  submitted: number;
  faultConfirmed: boolean;
  keys: Record<string, string>;
}

function readStoredRun(): StoredDemoRun {
  const empty: StoredDemoRun = { runId: null, submitted: 0, faultConfirmed: false, keys: {} };
  try {
    const raw = window.sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<StoredDemoRun>;
    return {
      runId: typeof parsed.runId === 'string' ? parsed.runId : null,
      submitted: typeof parsed.submitted === 'number' ? Math.max(0, Math.min(FIXTURES.length, parsed.submitted)) : 0,
      faultConfirmed: parsed.faultConfirmed === true,
      keys: parsed.keys && typeof parsed.keys === 'object' ? parsed.keys : {},
    };
  } catch {
    return empty;
  }
}

/**
 * Where the walkthrough has got to. Call this once, above every screen that
 * shows a `DemoPanel`, so the panel does not start again from step 1 when it
 * is unmounted and shown somewhere else.
 *
 * It is kept in session storage, idempotency keys included, so a reload in the
 * middle of a run resumes it, and sending again reuses the same keys instead
 * of creating duplicate requests.
 */
export function useDemoRun(): DemoRunState {
  const [initial] = useState(readStoredRun);
  const [runId, setRunId] = useState<string | null>(initial.runId);
  const [submitted, setSubmitted] = useState(initial.submitted);
  const [faultConfirmed, setFaultConfirmed] = useState(initial.faultConfirmed);
  const keys = useRef<Record<string, string>>(initial.keys);

  const persist = useCallback(() => {
    try {
      window.sessionStorage.setItem(
        DEMO_STORAGE_KEY,
        JSON.stringify({ runId, submitted, faultConfirmed, keys: keys.current } satisfies StoredDemoRun),
      );
    } catch {
      /* Storage full or blocked: the run still works, it just won't survive a reload. */
    }
  }, [runId, submitted, faultConfirmed]);
  useEffect(persist, [persist]);

  const keyFor = useCallback(
    (scope: string) => {
      if (!keys.current[scope]) {
        keys.current[scope] = newIdempotencyKey();
        persist();
      }
      return keys.current[scope];
    },
    [persist],
  );
  const countSubmitted = useCallback(() => setSubmitted((count) => count + 1), []);
  const reset = useCallback(() => {
    keys.current = {};
    setRunId(null);
    setSubmitted(0);
    setFaultConfirmed(false);
  }, []);

  return useMemo(
    () => ({ runId, submitted, faultConfirmed, setRunId, countSubmitted, setFaultConfirmed, keyFor, reset }),
    [runId, submitted, faultConfirmed, countSubmitted, keyFor, reset],
  );
}

/** The terminal command for step 2. The script picks the faulty version from the deployment manifest. */
export function faultCommandFor(appId: string): string {
  const env = appId === 'document-demo' ? '' : `INCIDENTPILOT_APP_ID=${appId} `;
  return `${env}${PYTHON} scripts/inject_fault.py`;
}

export const DEMO_FIXTURES = FIXTURES;

/**
 * Sending requests before the fault is in makes them succeed, so no incident
 * opens and nothing says why. The console cannot see the alias, so it asks.
 */
export function FaultConfirm({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="fault-confirm">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>I ran this command and it printed the alias moving to the faulty version.</span>
    </label>
  );
}

export interface PipelineRunner {
  appId: string;
  runId: string | null;
  submitted: number;
  total: number;
  busy: 'run' | 'requests' | null;
  error: ApiError | null;
  faultCommand: string;
  faultConfirmed: boolean;
  setFaultConfirmed: (value: boolean) => void;
  createRun: () => Promise<void>;
  submitRequests: () => Promise<void>;
  reset: () => void;
}

/**
 * Drives the demo through the same public API the rest of the UI uses.
 *
 * Step 2 is deliberately a terminal command, not a button: injecting the fault
 * is an owner-only CLI action and has no HTTP route. A public visitor must not
 * be able to break the demo application.
 */
export function usePipelineRunner(
  capabilities: Capabilities | null,
  demo: DemoRunState,
  onSubmitted: () => void,
): PipelineRunner {
  const appId = capabilities?.applications[0]?.app_id ?? 'document-demo';
  const { runId, submitted, faultConfirmed, setRunId, countSubmitted, setFaultConfirmed, keyFor } = demo;
  const [busy, setBusy] = useState<'run' | 'requests' | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const faultCommand = faultCommandFor(appId);

  const createRun = async () => {
    setBusy('run');
    setError(null);
    try {
      const run = await api.createDemoRun(appId, keyFor('run'));
      setRunId(run.demo_run_id);
    } catch (caught) {
      setError(caught as ApiError);
    } finally {
      setBusy(null);
    }
  };

  const submitRequests = async () => {
    if (!runId) return;
    setBusy('requests');
    setError(null);
    try {
      for (const fixture of FIXTURES.slice(submitted)) {
        await api.submitDemoRequest(runId, fixture, keyFor(`${runId}:${fixture}`));
        countSubmitted();
      }
      onSubmitted();
    } catch (caught) {
      setError(caught as ApiError);
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    setError(null);
    demo.reset();
  };

  return {
    appId,
    runId,
    submitted,
    total: FIXTURES.length,
    busy,
    error,
    faultCommand,
    faultConfirmed,
    setFaultConfirmed,
    createRun,
    submitRequests,
    reset,
  };
}

export function DemoPanel({
  capabilities,
  demo,
  onSubmitted,
}: {
  capabilities: Capabilities;
  demo: DemoRunState;
  onSubmitted: () => void;
}) {
  const { appId, runId, submitted, busy, error, faultCommand, faultConfirmed, setFaultConfirmed, createRun, submitRequests } = usePipelineRunner(
    capabilities,
    demo,
    onSubmitted,
  );

  return (
    <section className="demo-panel" aria-labelledby="demo-heading">
      <h2 id="demo-heading">Demo run</h2>

      <div className="demo-step">
        <span className={`n${runId ? ' done' : ''}`} aria-hidden="true">
          1
        </span>
        <div className="body">
          <p>Create a run for {appId}.</p>
          {runId ? (
            <code className="chip">{runId}</code>
          ) : (
            <button type="button" className="button small primary" onClick={() => void createRun()} disabled={busy !== null}>
              {busy === 'run' ? 'Creating…' : 'Create demo run'}
            </button>
          )}
        </div>
      </div>

      <div className="demo-step">
        <span className="n" aria-hidden="true">
          2
        </span>
        <div className="body">
          <p>Break the sample app from your terminal, in the project folder. There is deliberately no button for this.</p>
          <code className="command" tabIndex={0}>{faultCommand}</code>
          <CopyButton text={faultCommand} />
          <FaultConfirm checked={faultConfirmed} onChange={setFaultConfirmed} disabled={!runId || submitted > 0} />
        </div>
      </div>

      <div className="demo-step">
        <span className={`n${submitted >= FIXTURES.length ? ' done' : ''}`} aria-hidden="true">
          3
        </span>
        <div className="body">
          <p>Submit {FIXTURES.length} document requests against the broken alias.</p>
          <button
            type="button"
            className="button small primary"
            onClick={() => void submitRequests()}
            disabled={!runId || !faultConfirmed || busy !== null || submitted >= FIXTURES.length}
          >
            {busy === 'requests' ? `Submitting ${submitted}/${FIXTURES.length}…` : `Submit ${FIXTURES.length} requests`}
          </button>
          {submitted >= FIXTURES.length && busy === null && (
            <button type="button" className="button link" onClick={demo.reset}>
              Start another run
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="alert error" role="alert" style={{ marginTop: 10, marginBottom: 0 }}>
          <span aria-hidden="true">!</span>
          <div className="body">
            <p>
              <code>{error.code}</code> {error.message}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
