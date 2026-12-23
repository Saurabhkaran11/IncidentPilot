'use client';

import { Circle, CircleAlert, CircleCheck, CircleDot, Eye } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';

import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusPill } from '../components/ui/StatusPill';
import { useAuth } from '../auth';
import { clearDraft, emptyDraft, loadDraft, saveDraft } from '../connect/draft';
import { generateFiles } from '../connect/generate';
import type { ConnectDraft, FieldErrors, StepId } from '../connect/types';
import { STEPS } from '../connect/types';
import { firstInvalidStep, normalise, validateStep } from '../connect/validate';
import { Review } from './connect/Review';
import type { GeneratedFile } from './connect/Review';
import { STEP_INTRO, StepFields } from './connect/StepFields';

const TITLES: Record<StepId, string> = {
  workspace: 'Workspace',
  account: 'AWS account',
  application: 'Application',
  evidence: 'Evidence and data',
  approvers: 'Approvers',
  review: 'Review',
};

type StepState = 'current' | 'current-errors' | 'errors' | 'done' | 'todo';

const STATE_LABEL: Record<StepState, string> = {
  current: 'Current step',
  'current-errors': 'Current step, needs fixing',
  errors: 'Needs fixing',
  done: 'Done',
  todo: 'Not started',
};

const STATE_ICON: Record<StepState, LucideIcon> = {
  current: CircleDot,
  'current-errors': CircleAlert,
  errors: CircleAlert,
  done: CircleCheck,
  todo: Circle,
};

const LOG_GROUP_FUNCTION = /^[A-Za-z0-9_-]{1,64}$/;

function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/**
 * The Connect a product setup, a preview. Six steps collect the details of one
 * AWS Lambda product and generate an app config and two IAM policies for the
 * customer's team to review. Nothing here talks to AWS.
 *
 * Inputs keep what was typed (trimming while typing would eat the space in
 * "Acme Payments"); validation, the summary and the files use the trimmed
 * values from `normalise`. The draft is saved, as typed, on every change.
 */
export function Connect() {
  const { account } = useAuth();
  const accountId = account?.id ?? '';
  const [draft, setDraft] = useState<ConnectDraft>(() => loadDraft(accountId) ?? emptyDraft());
  // A returning visitor resumes at the first step that is not complete yet.
  const [step, setStep] = useState<StepId>(() => firstInvalidStep(normalise(draft)) ?? 'review');
  const [furthest, setFurthest] = useState(() => STEPS.indexOf(step));
  // Steps whose errors are showing: Continue or a jump found them invalid.
  const [checked, setChecked] = useState<ReadonlySet<StepId>>(() => new Set());
  const [files, setFiles] = useState<GeneratedFile[] | null>(null);
  const [generateFailed, setGenerateFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [focus, setFocus] = useState<{ to: 'heading' | 'error'; seq: number } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const clean = normalise(draft);
  const errors = checked.has(step) ? validateStep(step, clean) : {};
  const index = STEPS.indexOf(step);

  const save = (next: ConnectDraft) => {
    setDraft(next);
    saveDraft(accountId, next);
  };
  const update = (patch: Partial<ConnectDraft>) => save({ ...draft, ...patch });

  // Move focus after the new step or its errors have rendered.
  useEffect(() => {
    if (!focus) return;
    const firstError = panelRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (focus.to === 'error' && firstError) firstError.focus();
    else headingRef.current?.focus();
  }, [focus]);

  // The files are generated in the browser (the fingerprint uses Web Crypto).
  useEffect(() => {
    if (step !== 'review') return;
    let cancelled = false;
    setGenerateFailed(false);
    generateFiles(normalise(draft))
      .then((generated) => {
        if (!cancelled) setFiles(generated);
      })
      .catch((cause: unknown) => {
        // Web Crypto is missing outside a secure context (plain http on a non-local host).
        console.error('Could not generate the Connect files', cause);
        if (!cancelled) setGenerateFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [step, draft]);

  const goTo = (target: StepId) => {
    setNotice('');
    const targetIndex = STEPS.indexOf(target);
    // Moving forward needs every step before the target to be valid; the
    // first one that is not opens with its errors showing.
    // The log group defaults from the function name on the way into Evidence or
    // past it (a jump from the step list), before anything is checked.
    let next = draft;
    if (targetIndex >= STEPS.indexOf('evidence') && !draft.logGroup.trim() && LOG_GROUP_FUNCTION.test(clean.functionName)) {
      next = { ...next, logGroup: `/aws/lambda/${clean.functionName}` };
    }
    if (targetIndex > index) {
      const nextClean = normalise(next);
      const blocking = STEPS.slice(0, targetIndex).find((s) => hasErrors(validateStep(s, nextClean)));
      if (blocking) {
        if (next !== draft) save(next);
        setChecked((previous) => new Set(previous).add(blocking));
        setStep(blocking);
        setFocus({ to: 'error', seq: Date.now() });
        return;
      }
    }
    if (target === 'review') {
      setFiles(null);
      if (!draft.reachedReview) next = { ...next, reachedReview: true };
    }
    if (next !== draft) save(next);
    setStep(target);
    setFurthest((previous) => Math.max(previous, targetIndex));
    setFocus({ to: 'heading', seq: Date.now() });
  };

  const clear = () => {
    clearDraft(accountId);
    setDraft(emptyDraft());
    setChecked(new Set());
    setFiles(null);
    setStep('workspace');
    setFurthest(0);
    setNotice('Draft cleared.');
    setFocus({ to: 'heading', seq: Date.now() });
  };

  const stateOf = (s: StepId): StepState => {
    const invalid = s === 'review' ? firstInvalidStep(clean) !== null : hasErrors(validateStep(s, clean));
    if (s === step) return checked.has(s) && invalid ? 'current-errors' : 'current';
    if (checked.has(s) && invalid) return 'errors';
    if (STEPS.indexOf(s) <= furthest && !invalid) return 'done';
    return 'todo';
  };

  const actions = (
    <div className="connect-actions">
      {index > 0 && (
        <Button onClick={() => goTo(STEPS[index - 1])}>Back</Button>
      )}
      {step !== 'review' && (
        <Button type="submit" variant="primary">
          Continue
        </Button>
      )}
    </div>
  );

  return (
    <main className="overview console-page connect-page" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <PageHeader
          title="Connect a product"
          intro="Describe one product and get its app config and IAM policies to review with your team."
          actions={
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear draft
            </Button>
          }
        />
        <p className="connect-notice" role="status">
          {notice}
        </p>

        <section className="connect-scope" aria-labelledby="connect-scope-heading">
          <h2 id="connect-scope-heading">Supported today</h2>
          <p>
            An AWS Lambda function behind an alias, a DynamoDB results table and CloudWatch Logs. One runbook,{' '}
            <code>document-alias-rollback-v1</code>: an alias rollback and a bounded replay of the failed requests.
            A plan expires after 10 minutes.
          </p>
          <p>
            Nothing on this page connects to AWS. It checks your answers and generates four files for your team to
            review.
          </p>
        </section>

        <div className="connect-layout">
          <nav className="connect-steps" aria-label="Setup steps">
            <ol>
              {STEPS.map((s) => {
                const state = stateOf(s);
                const Icon = STATE_ICON[state];
                const current = state === 'current' || state === 'current-errors';
                return (
                  <li key={s}>
                    <button
                      type="button"
                      className="connect-step"
                      data-state={state}
                      aria-label={TITLES[s]}
                      aria-current={current ? 'step' : undefined}
                      aria-describedby={`connect-state-${s}`}
                      onClick={() => goTo(s)}
                    >
                      <Icon size={16} aria-hidden="true" className="connect-step-icon" />
                      <span className="connect-step-text">
                        <span className="connect-step-title">{TITLES[s]}</span>
                        <span className="connect-step-state" id={`connect-state-${s}`}>
                          {STATE_LABEL[state]}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <section className="card connect-panel" aria-labelledby="connect-step-heading" ref={panelRef}>
            <div className="connect-panel-head">
              <h2 id="connect-step-heading" ref={headingRef} tabIndex={-1}>
                {TITLES[step]}
              </h2>
              <StatusPill icon={Eye}>Preview</StatusPill>
            </div>
            <p className="connect-intro">{STEP_INTRO[step]}</p>

            {step === 'review' ? (
              <>
                <Review draft={clean} files={files} failed={generateFailed} />
                {actions}
              </>
            ) : (
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  goTo(STEPS[index + 1]);
                }}
              >
                <StepFields step={step} draft={draft} errors={errors} update={update} />
                {actions}
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
