import { Check, FlaskConical, Lock, RotateCcw, ShieldAlert, Terminal } from 'lucide-react';
import { forwardRef } from 'react';
import type { ReactNode } from 'react';

import type { PipelineRunner as Runner } from '../DemoPanel';
import { CopyButton, FaultConfirm } from '../DemoPanel';
import { PanelHead } from '../overview/PanelHead';

function Step({
  n,
  title,
  state,
  children,
  id,
}: {
  n: number;
  title: string;
  state: 'done' | 'current' | 'locked' | 'manual';
  children: ReactNode;
  id: string;
}) {
  return (
    <li className={`run-step ${state}`} id={id} tabIndex={-1}>
      <span className="run-step-n" aria-hidden="true">
        {state === 'done' ? <Check size={14} /> : state === 'locked' ? <Lock size={12} /> : state === 'manual' ? <Terminal size={12} /> : n}
      </span>
      <div className="run-step-body">
        <h3>
          {title}
          <span className="visually-hidden">
            {state === 'done'
              ? ' (done)'
              : state === 'locked'
                ? ' (locked until the step before is done)'
                : state === 'manual'
                  ? ' (manual step, not tracked here)'
                  : ' (next)'}
          </span>
        </h3>
        {children}
      </div>
    </li>
  );
}

/** Steps 1-3 of the pipeline, run from the browser (and one terminal command). */
export const PipelineRunner = forwardRef<HTMLElement, { runner: Runner; disabled?: boolean; embedded?: boolean }>(function PipelineRunner(
  { runner, disabled, embedded },
  ref,
) {
  const { appId, runId, submitted, total, busy, error, faultCommand, faultConfirmed, setFaultConfirmed, createRun, submitRequests, reset } =
    runner;
  const sent = submitted >= total;
  const step2 = !runId ? 'locked' : faultConfirmed || sent ? 'manual' : 'current';

  return (
    <section className={embedded ? 'runner embedded' : 'card runner'} aria-labelledby="runner-heading" ref={ref}>
      <PanelHead id="runner-heading" title="Pipeline runner" icon={FlaskConical} tone="blue">
        {sent && busy === null && (
          <button type="button" className="text-button" onClick={reset}>
            <RotateCcw size={14} aria-hidden="true" />
            Start another run
          </button>
        )}
      </PanelHead>

      <ol className="run-steps">
        <Step n={1} id="run-step-1" title={`Create a run for ${appId}`} state={runId ? 'done' : 'current'}>
          {runId ? (
            <p className="run-step-meta">
              Run <code>{runId}</code> is ready.
            </p>
          ) : (
            <>
              <p>A run groups the requests you send next, so the incident they cause can be traced back to it.</p>
              <button type="button" className="button primary small" onClick={() => void createRun()} disabled={disabled || busy !== null}>
                {busy === 'run' ? 'Creating run…' : 'Create run'}
              </button>
            </>
          )}
        </Step>

        <Step n={2} id="run-step-2" title="Break the alias from your terminal" state={step2}>
          <p className="guardrail-tag">
            <ShieldAlert size={14} aria-hidden="true" />
            Protected action, terminal only
          </p>
          <p>
            Points the alias at the faulty version recorded in the deployment manifest. It has no button or API route on
            purpose, so only someone with the project on their machine can break the demo. Run it in the project folder.
          </p>
          <code className="command" tabIndex={0}>
            {faultCommand}
          </code>
          <CopyButton text={faultCommand} />
          <FaultConfirm checked={faultConfirmed} onChange={setFaultConfirmed} disabled={!runId || submitted > 0} />
        </Step>

        <Step n={3} id="run-step-3" title={`Send ${total} document requests`} state={!runId ? 'locked' : sent ? 'done' : 'current'}>
          <p>They hit the broken alias, fail, and open an incident. The investigation starts on its own.</p>
          {runId && !faultConfirmed && !sent && (
            <p className="run-step-warn" id="send-locked-reason">
              Run the step 2 command first. Against a healthy alias these requests succeed, so no incident opens.
            </p>
          )}
          <div className="burst" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={i < submitted ? 'sent' : busy === 'requests' && i === submitted ? 'sending' : ''} />
            ))}
          </div>
          <div className="burst-row">
            <button
              type="button"
              className="button primary small"
              onClick={() => void submitRequests()}
              disabled={disabled || !runId || !faultConfirmed || busy !== null || sent}
              aria-describedby={runId && !faultConfirmed && !sent ? 'send-locked-reason' : undefined}
            >
              {busy === 'requests' ? `Sending ${submitted + 1} of ${total}…` : sent ? `${total} requests sent` : `Send ${total} requests`}
            </button>
            <span className="burst-count" role="status">
              {submitted}/{total} sent
            </span>
          </div>
          {sent && (
            <p className="run-step-meta">
              Sent. Watch stage 4 above: the incident appears there within a few seconds. If none does, the alias was
              probably still healthy; start another run and check the step 2 output.
            </p>
          )}
        </Step>
      </ol>

      {error && (
        <div className="alert error" role="alert">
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
});
