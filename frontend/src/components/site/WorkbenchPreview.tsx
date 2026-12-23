/**
 * The landing page's product preview: the worked example (IncidentSimulation)
 * inside a frame that looks like the workbench, with a figure strip above it
 * and a telemetry rail beside it.
 *
 * ILLUSTRATIVE DATA -- nothing here calls the API. Every figure in the frame
 * follows the simulation's own state, so the frame never claims a step the
 * example has not reached: no rollback step runs until the visitor
 * approves, and an expired or rejected plan shows that nothing was changed.
 */

import { Ban, Check, ChevronDown, CircleDashed, Clock, FlaskConical, LoaderCircle, Search, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';

import { KpiStrip } from '../ui/KpiStrip';
import type { KpiItem } from '../ui/KpiStrip';
import { cx } from '../ui/cx';
import { EVIDENCE, IncidentSimulation } from './IncidentSimulation';
import type { Phase, SimulationState } from './IncidentSimulation';

/**
 * The investigator's five tools, and what each one read in this example. All
 * of them read; none can change anything. The findings match the evidence the
 * simulation shows and the repository's demo runbook
 * (demo/manifests/document-alias-rollback-v1.runbook.json).
 */
const TOOLS: { name: string; read: string }[] = [
  { name: 'Incident context', read: 'inc_3X8PZ6WD0B, document processor: 3 requests failed after alias “live” moved to version 7.' },
  { name: 'Error logs', read: 'Access denied writing to results-quarantine, on all 3 failed requests.' },
  {
    name: 'Release and config difference',
    read: 'Alias “live” moved from version 6 to 7. RESULTS_TABLE changed in version 7. The execution role is unchanged.',
  },
  { name: 'Affected requests', read: 'invoice-a, invoice-b and invoice-c failed. None had been replayed.' },
  {
    name: 'Runbook',
    read: '“Roll back the document processor alias to its known-good version”: 5 eligibility checks, 5 contraindications.',
  },
];

/** Which tool produced each evidence finding. */
const EVIDENCE_TOOL: Record<string, string> = {
  'Error log': 'Error logs',
  Deployment: 'Release and config difference',
  Configuration: 'Release and config difference',
  Permissions: 'Release and config difference',
};

const AFTER_APPROVAL: Phase[] = ['applying', 'canary', 'replaying', 'recovered'];
/** A plan existed and was closed without any change: rejected, expired, or a late approval refused. */
const CLOSED: Phase[] = ['rejected', 'expired', 'refused'];
/** No plan exists yet. */
const BEFORE_PLAN: Phase[] = ['failing', 'investigating'];

type StepState = 'done' | 'running' | 'idle' | 'waiting' | 'skipped' | 'blocked';

/**
 * Where each executor step stands in a given phase, and the words for it. No
 * step runs before approval, but the reason differs by state, so the label
 * says which: no plan yet, waiting for a decision, cancelled, or blocked.
 */
function executorSteps(phase: Phase): { label: string; state: StepState; text: string }[] {
  const order: Phase[] = ['applying', 'canary', 'replaying', 'recovered'];
  const at = order.indexOf(phase);
  const step = (index: number): { state: StepState; text: string } => {
    if (phase === 'refused') return { state: 'blocked', text: 'Blocked' };
    if (phase === 'expired' || phase === 'rejected') return { state: 'skipped', text: 'Cancelled' };
    if (phase === 'awaiting') return { state: 'waiting', text: index === 0 ? 'Next, once approved' : 'Queued' };
    if (at < 0) return { state: 'idle', text: 'No plan yet' };
    if (index < at || (index === at && phase === 'recovered')) return { state: 'done', text: 'Done' };
    if (index === at) return { state: 'running', text: 'Running' };
    return { state: 'waiting', text: 'Queued' };
  };
  return [
    { label: 'Roll alias “live” back to v6', ...step(0) },
    { label: 'Send one canary request', ...step(1) },
    { label: 'Replay the 3 named requests', ...step(2) },
    { label: 'Write the receipt', ...step(3) },
  ];
}

/** What the rollback panel says under the steps, per state. */
const STEP_NOTE: Partial<Record<Phase, string>> = {
  failing: 'The investigator has not proposed a plan yet.',
  investigating: 'The investigator is still reading. No plan yet.',
  awaiting: 'Nothing runs until a person approves the plan.',
  expired: 'The plan expired before anyone decided. No step ran, so the alias still points to v7.',
  refused: 'The approval arrived after the plan expired, so the executor refused it. No step ran.',
  rejected: 'The plan was rejected. No step ran, so the alias still points to v7.',
};

function StepIcon({ state }: { state: StepState }) {
  if (state === 'done') return <Check size={14} aria-hidden="true" className="text-green-mark" />;
  if (state === 'running') return <LoaderCircle size={14} aria-hidden="true" className="text-blue-mark motion-safe:animate-spin" />;
  if (state === 'waiting') return <Clock size={14} aria-hidden="true" className="text-amber" />;
  if (state === 'blocked') return <Ban size={14} aria-hidden="true" className="text-red" />;
  if (state === 'skipped') return <X size={14} aria-hidden="true" className="text-ink-faint" />;
  return <CircleDashed size={14} aria-hidden="true" className="text-ink-faint" />;
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function figures({ phase, secondsLeft, failed }: SimulationState): KpiItem[] {
  const approved = AFTER_APPROVAL.includes(phase);
  const ttl: Pick<KpiItem, 'value' | 'sub' | 'tone'> =
    phase === 'awaiting'
      ? { value: clock(secondsLeft), sub: 'Left to decide, 10-minute cap', tone: 'awaiting' }
      : phase === 'expired'
        ? { value: 'Expired', sub: 'Nobody decided. Nothing changed.', tone: 'awaiting' }
        : phase === 'refused'
          ? { value: 'Refused', sub: 'Approved too late. Nothing changed.', tone: 'attention' }
          : phase === 'rejected'
            ? { value: 'Closed', sub: 'Rejected. Nothing changed.' }
            : approved
              ? { value: 'Approved', sub: 'Inside the 10-minute cap' }
              : { value: '10 min', sub: 'Cap, starts when a plan is ready' };
  const diff: Pick<KpiItem, 'value' | 'sub'> = BEFORE_PLAN.includes(phase)
    ? { value: null, sub: 'No plan yet' }
    : CLOSED.includes(phase)
      ? { value: 'v7 → v6', sub: 'Not applied, plan closed' }
      : phase === 'awaiting'
        ? { value: 'v7 → v6', sub: 'Proposed, not applied' }
        : phase === 'applying'
          ? { value: 'v7 → v6', sub: 'Applying' }
          : { value: 'v7 → v6', sub: 'Applied' };
  const recovered = phase === 'recovered';
  return [
    {
      key: 'requests',
      label: 'Affected requests',
      // Counts up with the simulation: a request is only affected once it has failed.
      value: String(failed),
      sub: failed === 0 ? 'None failed yet' : ['invoice-a', 'invoice-b', 'invoice-c'].slice(0, failed).join(', '),
      tone: failed > 0 && !recovered ? 'attention' : undefined,
    },
    { key: 'ttl', label: 'Plan lifetime', ...ttl },
    { key: 'diff', label: 'Alias diff', ...diff },
    { key: 'guards', label: 'Guard checks', value: '7', sub: 'Refusal rules, each with a test' },
  ];
}

/** The workbench's top bar, drawn for recognition. It is decoration: nothing in it is a control. */
function FrameChrome() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5">
      <span className="hidden items-center gap-1.5 text-sm font-semibold text-ink sm:inline-flex">
        <svg viewBox="0 0 28 20" width="20" height="14" focusable="false">
          <path d="M1 10h8M19 10h8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="11" y="3" width="6" height="14" rx="1.6" className="fill-brand" />
        </svg>
        IncidentPilot
      </span>
      <span className="hidden min-w-0 gap-1 overflow-hidden text-xs font-medium sm:flex">
        {['Overview', 'Incidents', 'Approvals', 'Receipts'].map((view) => (
          <span
            key={view}
            className={cx(
              'shrink-0 rounded-full px-2.5 py-1',
              view === 'Incidents' ? 'bg-subtle text-ink' : 'text-ink-muted',
              view === 'Receipts' || view === 'Approvals' ? 'hidden md:inline' : '',
            )}
          >
            {view}
          </span>
        ))}
      </span>
      <span className="ml-auto hidden min-w-0 items-center gap-2 rounded-control border border-line bg-canvas px-2.5 py-1 text-xs text-ink-faint lg:flex lg:w-56">
        <Search size={13} />
        Search incidents
      </span>
      <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-subtle px-2.5 py-1 text-xs font-medium text-ink-muted lg:ml-0">
        <FlaskConical size={13} />
        Example incident · Simulated
      </span>
    </div>
  );
}

/** A rail panel that opens and closes. Native details/summary, so it works with a keyboard and a screen reader. */
function Drawer({ title, meta, defaultOpen = true, children }: { title: string; meta?: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group rounded-card border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-card px-4 py-3 text-xs font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {meta && <span className="ml-1.5 font-normal text-ink-muted">{meta}</span>}
        </span>
        <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-4 pt-3 pb-4">{children}</div>
    </details>
  );
}

/** One line inside a drawer that opens to show what is behind it. */
function Inspect({ icon, label, status, children }: { icon: ReactNode; label: string; status: string; children: ReactNode }) {
  return (
    <details className="group/inspect">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-control py-1 text-xs text-ink hover:bg-subtle [&::-webkit-details-marker]:hidden">
        <span className="shrink-0">{icon}</span>
        <span className="min-w-0 flex-1">{label}</span>
        <span className="shrink-0 text-ink-faint">{status}</span>
        <ChevronDown
          size={12}
          aria-hidden="true"
          className="shrink-0 text-ink-faint transition-transform group-open/inspect:rotate-180"
        />
      </summary>
      <div className="mt-1 mb-2 ml-5 rounded-control border border-line bg-subtle px-2.5 py-2 text-xs leading-5 text-ink">{children}</div>
    </details>
  );
}

function Rail({ state }: { state: SimulationState }) {
  const { phase, evidence } = state;
  const steps = executorSteps(phase);
  const reading = phase === 'investigating' && evidence < EVIDENCE.length;
  const read = !BEFORE_PLAN.includes(phase) || evidence === EVIDENCE.length;
  const toolStatus = read ? 'Read' : reading ? 'Reading' : 'Not read yet';
  const toolIcon = read ? (
    <Check size={13} aria-hidden="true" className="text-green-mark" />
  ) : reading ? (
    <LoaderCircle size={13} aria-hidden="true" className="text-blue-mark motion-safe:animate-spin" />
  ) : (
    <CircleDashed size={13} aria-hidden="true" className="text-ink-faint" />
  );
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Drawer title="Rollback and canary">
        <section aria-label="Rollback and canary">
          <p className="m-0 mb-3 font-mono text-xs tabular-nums text-ink-muted">
            {BEFORE_PLAN.includes(phase) ? (
              'No plan yet'
            ) : (
              <>
                alias live <span className="text-ink">v7</span> → <span className="text-ink">v6</span>
              </>
            )}
          </p>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {steps.map((step) => (
              <li key={step.label} className="flex items-start gap-2 text-xs leading-5">
                <span className="mt-0.5 shrink-0">
                  <StepIcon state={step.state} />
                </span>
                <span className={cx('min-w-0 flex-1', step.state === 'done' || step.state === 'running' ? 'text-ink' : 'text-ink-muted')}>
                  {step.label}
                </span>
                <span
                  data-testid="rollback-step-status"
                  className={cx('shrink-0', step.state === 'blocked' ? 'font-medium text-red' : step.state === 'waiting' ? 'text-ink-muted' : 'text-ink-faint')}
                >
                  {step.text}
                </span>
              </li>
            ))}
          </ol>
          {STEP_NOTE[phase] && <p className="mt-3 mb-0 text-xs text-ink-muted">{STEP_NOTE[phase]}</p>}
        </section>
      </Drawer>
      <Drawer title="Evidence" meta={`${evidence} of ${EVIDENCE.length}`}>
        <ul className="m-0 flex list-none flex-col p-0">
          {EVIDENCE.map((item, index) => {
            const have = index < evidence;
            return (
              <li key={item.source}>
                <Inspect
                  icon={have ? <Check size={13} aria-hidden="true" className="text-green-mark" /> : <CircleDashed size={13} aria-hidden="true" className="text-ink-faint" />}
                  label={item.source}
                  status={have ? 'Collected' : 'Pending'}
                >
                  {have ? (
                    <>
                      <span className="block">{item.finding}</span>
                      <span className="mt-1 block text-ink-muted">Read by: {EVIDENCE_TOOL[item.source]}</span>
                    </>
                  ) : (
                    <span className="text-ink-muted">Not collected yet. It comes from {EVIDENCE_TOOL[item.source]}.</span>
                  )}
                </Inspect>
              </li>
            );
          })}
        </ul>
      </Drawer>
      <Drawer title="Investigator tools" meta="5, read-only">
        <p className="m-0 mb-2 text-xs leading-5 text-ink-muted">
          Rules-based in simulation mode. Every tool reads; none can change anything. Open one to see what it read.
        </p>
        <ul className="m-0 flex list-none flex-col p-0">
          {TOOLS.map((tool) => (
            <li key={tool.name}>
              <Inspect icon={toolIcon} label={tool.name} status={toolStatus}>
                {read ? tool.read : <span className="text-ink-muted">{reading ? 'Reading now.' : 'Runs once the incident is opened.'}</span>}
              </Inspect>
            </li>
          ))}
        </ul>
      </Drawer>
    </div>
  );
}

/** Plain facts about the product, each one backed by the repository. Static on purpose: no ticker animation. */
const FACTS = ['5 read-only tools', '10-minute plan lifetime', '7 automated refusal tests', 'MIT licensed'];

export function FactStrip() {
  return (
    <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-x-5 gap-y-2 p-0 text-xs font-medium text-ink-muted" aria-label="At a glance">
      {FACTS.map((fact, index) => (
        <li key={fact} className="flex items-center gap-5">
          {index > 0 && <span aria-hidden="true" className="hidden h-3 w-px bg-line-strong sm:block" />}
          <span className="tabular-nums">{fact}</span>
        </li>
      ))}
    </ul>
  );
}

export function WorkbenchPreview() {
  const [state, setState] = useState<SimulationState>({ phase: 'awaiting', secondsLeft: 600, failed: 3, evidence: 4 });
  const onStateChange = useCallback((next: SimulationState) => setState(next), []);

  return (
    <div
      // The frame fades into the page at the bottom. The fade covers only the
      // empty padding under the content, never a control.
      className="overflow-hidden rounded-t-card border border-b-0 border-line-strong bg-canvas pb-12 shadow-raised [mask-image:linear-gradient(to_bottom,black_calc(100%-3rem),transparent)]"
    >
      <FrameChrome />
      <div className="flex flex-col gap-4 p-3 sm:p-5">
        <KpiStrip items={figures(state)} className="shadow-none" label="Example incident figures" />
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="min-w-0 rounded-card border border-line bg-surface p-3 sm:p-4">
            <IncidentSimulation onStateChange={onStateChange} />
          </div>
          <Rail state={state} />
        </div>
      </div>
    </div>
  );
}
