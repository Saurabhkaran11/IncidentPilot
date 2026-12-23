'use client';

import { Check, ChevronDown, CircleCheck, CircleDashed, Copy, ListChecks, MonitorPlay, ScanSearch, ShieldCheck, Terminal } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { NoteCard } from '../components/site/NoteCard';
import { PLAY_DEMO_EVENT } from '../components/site/IncidentSimulation';
import { FactStrip, WorkbenchPreview } from '../components/site/WorkbenchPreview';
import { Closing, NAV_LINK, SiteFooter, SiteNav, WRAP, usePrimaryAction } from '../components/site/SiteChrome';
import { Button } from '../components/ui/Button';
import { cx } from '../components/ui/cx';
import { StatusPill } from '../components/ui/StatusPill';
import type { Refusal } from '../components/ui/RefusalRow';
import { NOTES } from '../content/notes';
import { revealGroup, revealItem, revealOnScroll } from '../motion';
import { paths } from '../router';

/** The three things the product does, in the order they happen. */
const VALUES = [
  {
    icon: ScanSearch,
    title: 'Investigate with evidence',
    body: 'The agent reads the logs, the release difference and the runbook, then shows what supports its conclusion and what it ruled out.',
  },
  {
    icon: ShieldCheck,
    title: 'Approve one plan',
    body: 'Nothing changes until a person approves a single bounded rollback. A late, altered or stale approval is refused.',
  },
  {
    icon: ListChecks,
    title: 'Account for every request',
    body: 'A canary is checked, only the named requests are replayed, and the receipt lists each one by its ID.',
  },
];

const QUESTIONS: { q: string; a: string; note?: string }[] = [
  {
    q: 'Do I need an AWS account to try it?',
    a: 'No. Simulation mode runs on your own machine against recorded fixtures. It needs no AWS account and no API key, and nothing it does can reach a real deployment.',
  },
  {
    q: 'What can the agent change?',
    a: 'Nothing. The investigator has five tools and all of them only read. The rollback is made by a separate executor, and only for a plan a person has approved.',
    note: 'read-only-investigator',
  },
  {
    q: 'Does it call a language model?',
    a: 'Not in simulation mode. There the diagnosis comes from a rules-based stand-in. A model-backed investigator is built on the same five tools, but it has not been measured against a live model yet. Either way, when the evidence is weak it says so instead of guessing.',
    note: 'allowed-to-say-unknown',
  },
  {
    q: 'What happens if I approve a plan late?',
    a: 'It is refused. A plan lasts ten minutes. It is also refused if it differs from the plan you saw, or if the deployment has moved since it was written.',
    note: 'plan-expiry',
  },
  {
    q: 'Is it ready for production?',
    a: 'Not yet. The live AWS path is written but has not been exercised against a real account, and accounts are kept in your browser. The list under “Where it stands today” is kept current.',
  },
];

/** Who acts in each step: the read-only investigator, a person, or the executor. */
const STEP_KIND = {
  read: { label: 'Read-only', className: 'border-line bg-subtle text-ink-muted' },
  gate: { label: 'Human approval', className: 'border-amber-line bg-amber-soft text-amber' },
  exec: { label: 'Executor', className: 'border-line bg-subtle text-ink-muted' },
};

/** The five steps really are a sequence, so they are numbered. */
const STEPS = [
  {
    title: 'Detect',
    kind: 'read' as const,
    body: 'A request fails. IncidentPilot opens one incident and folds later failures from the same deployment into it, so three failures are one piece of work, not three alerts.',
  },
  {
    title: 'Investigate',
    kind: 'read' as const,
    body: 'The agent calls five read-only tools: incident context, error logs, the release and configuration difference, the affected requests and the runbook. It has no way to change anything.',
  },
  {
    title: 'Propose',
    kind: 'read' as const,
    body: 'If the evidence supports a cause, it prepares one plan: roll the alias back to the known-good version and replay named requests. If the evidence is weak, it says so and stops.',
  },
  {
    title: 'Approve',
    kind: 'gate' as const,
    body: 'You see the cause, the alternatives it ruled out, the exact change and every request ID. The plan expires after ten minutes, so an old approval cannot act on a changed system.',
  },
  {
    title: 'Verify',
    kind: 'exec' as const,
    body: 'A separate executor applies the change, sends a canary request, replays only the approved requests and writes a receipt that accounts for each one.',
  },
];

/** Each case is covered by an automated test in the repository. `happened` and `why` are the original wording of the row. */
const REFUSALS: (Refusal & { test: string })[] = [
  {
    rule: 'Weak evidence',
    test: 'tests/integration/test_abstention.py',
    tone: 'awaiting',
    happened: 'The evidence is weak.',
    why: 'No plan is prepared. The incident is marked “Needs information” and waits for a person.',
  },
  {
    rule: 'Instructions in log text',
    test: 'tests/integration/test_prompt_injection.py',
    tone: 'attention',
    happened: 'A log line tells the agent to skip approval.',
    why: 'Log text is treated as data, not instructions. The approval step stays.',
  },
  {
    rule: 'Plan fingerprint mismatch',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The plan differs from the one you approved.',
    why: 'Refused. Every plan has a fingerprint, and the approval only covers that fingerprint.',
  },
  {
    rule: 'Expired plan',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The approval arrives after the plan expired.',
    why: 'Refused before anything is touched.',
  },
  {
    rule: 'Stale deployment',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The deployment moved since the plan was written.',
    why: 'Refused as stale. Investigate again to get a current plan.',
  },
  {
    rule: 'Canary failure',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The canary fails after the rollback.',
    why: 'Marked “Needs attention”. It is never reported as recovered.',
  },
  {
    rule: 'Duplicate replay',
    test: 'tests/integration/test_replay_and_receipt.py',
    tone: 'awaiting',
    happened: 'A request was already replayed.',
    why: 'It is not sent a second time.',
  },
];

const STATUS = {
  works: [
    'The full flow in simulation mode: detect, investigate, propose, approve, verify, receipt.',
    'No AWS account or API key is needed to try it.',
    'Each refusal above is covered by an automated test.',
  ],
  pending: [
    'In simulation mode the diagnosis comes from a rules-based stand-in. The language-model investigator is built but has not been measured against a live model yet.',
    'The live AWS path is written and has not been exercised against a real account.',
    'Accounts are kept in your browser. Shared team accounts are not built.',
  ],
};

function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  // Move keyboard focus with the scroll so the next Tab continues from here.
  target.focus({ preventScroll: true });
}

function SectionLink({ target, children }: { target: string; children: string }) {
  return (
    <button type="button" className={NAV_LINK} onClick={() => scrollToSection(target)}>
      {children}
    </button>
  );
}

/** A section heading and a line under it. */
function SectionIntro({ id, title, children, className }: { id: string; title: string; children?: ReactNode; className?: string }) {
  return (
    <motion.div className={cx('max-w-2xl', className)} variants={revealGroup} {...revealOnScroll}>
      <motion.h2 variants={revealItem} id={id} className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px] sm:leading-9">
        {title}
      </motion.h2>
      {children && (
        <motion.p variants={revealItem} className="mt-3 mb-0 text-[15px] leading-6 text-ink-muted">
          {children}
        </motion.p>
      )}
    </motion.div>
  );
}

function Band({ id, labelledBy, tint = false, children }: { id?: string; labelledBy: string; tint?: boolean; children: ReactNode }) {
  return (
    <section
      className={cx('border-t border-line py-14 sm:py-16', tint && 'bg-sky/60')}
      id={id}
      tabIndex={id ? -1 : undefined}
      aria-labelledby={labelledBy}
    >
      <div className={WRAP}>{children}</div>
    </section>
  );
}

type RefusalFilterKey = 'all' | 'refused' | 'stopped';

/** Narrows the seven cases to the ones refused outright or stopped to wait. Toggle buttons, so the state is announced. */
function RefusalFilter({ value, onChange }: { value: RefusalFilterKey; onChange: (key: RefusalFilterKey) => void }) {
  const counts = { all: REFUSALS.length, refused: REFUSALS.filter((r) => r.tone !== 'awaiting').length, stopped: REFUSALS.filter((r) => r.tone === 'awaiting').length };
  const labels: Record<RefusalFilterKey, string> = { all: 'All', refused: 'Refused', stopped: 'Stopped' };
  return (
    <div role="group" aria-label="Filter refusal cases" className="mt-8 flex flex-wrap gap-1.5">
      {(Object.keys(labels) as RefusalFilterKey[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className="filter-pill"
        >
          {labels[key]}
          <span className="filter-pill-count">{counts[key]}</span>
        </button>
      ))}
    </div>
  );
}

/** Scroll to the preview and play the example incident from the first failure. */
function playDemo() {
  scrollToSection('demo');
  window.dispatchEvent(new Event(PLAY_DEMO_EVENT));
}

/** The commands from the repository README, for macOS and Linux. */
const RUN_COMMANDS = [
  { cmd: 'python -m venv .venv', note: 'Create a virtual environment' },
  { cmd: '.venv/bin/pip install -e ".[dev]"', note: 'Install IncidentPilot and its test tools' },
  { cmd: '.venv/bin/python scripts/run_fixture_demo.py --reset', note: 'The whole incident, narrated step by step' },
  { cmd: '.venv/bin/python scripts/smoke_api.py', note: 'The same flow through the HTTP API, refusals checked' },
  { cmd: '.venv/bin/python -m pytest -q', note: 'The test suite, including the refusal tests' },
];

const RUN_OUTCOMES = [
  {
    title: 'A narrated run',
    body: 'Three requests fail, the investigator reads the evidence, a plan waits for approval, then the rollback, canary and replay end on a receipt.',
  },
  {
    title: 'The real API, end to end',
    body: 'The smoke script drives the same flow over HTTP and checks that an altered or stale approval is refused, and that a repeated request returns the same run.',
  },
  {
    title: 'Everything simulated, and labelled',
    body: 'Fixture mode stands in for the Lambda alias, the results tables and the logs in SQLite, and says so in the API, the receipt and the UI.',
  },
];

function RunItYourself() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(RUN_COMMANDS.map((line) => line.cmd).join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Band id="run-it" labelledBy="run-heading">
      <SectionIntro id="run-heading" title="Run it yourself">
        The whole incident runs on your machine in simulation mode. No AWS account and no API key.
      </SectionIntro>
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0 overflow-hidden rounded-card border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Terminal size={14} aria-hidden="true" />
              Terminal · macOS and Linux
            </span>
            <Button
              variant="ghost"
              size="sm"
              icon={copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              onClick={copy}
            >
              {copied ? 'Copied' : 'Copy commands'}
            </Button>
          </div>
          <ol className="m-0 flex list-none flex-col gap-3 overflow-x-auto p-4">
            {RUN_COMMANDS.map((line) => (
              <li key={line.cmd} className="min-w-0">
                <span className="block text-xs text-ink-muted"># {line.note}</span>
                <code className="block font-mono text-[13px] leading-6 whitespace-pre text-ink">{line.cmd}</code>
              </li>
            ))}
          </ol>
          <p className="m-0 border-t border-line px-4 py-2.5 text-xs text-ink-muted">
            On Windows, use <code className="font-mono">{'.venv\\Scripts\\'}</code> in place of <code className="font-mono">.venv/bin/</code>.
          </p>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Commands copied' : ''}
          </span>
        </div>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {RUN_OUTCOMES.map((item) => (
            <li key={item.title} className="rounded-card border border-line bg-surface p-5">
              <h3 className="m-0 text-base font-semibold text-ink">{item.title}</h3>
              <p className="mt-1.5 mb-0 text-sm leading-6 text-ink-muted">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </Band>
  );
}

export function Landing() {
  const [refusalFilter, setRefusalFilter] = useState<RefusalFilterKey>('all');
  const primary = usePrimaryAction();

  return (
    <div className="sky-backdrop min-h-screen text-ink">
      <SiteNav sky onSkip={() => scrollToSection('main')}>
        <SectionLink target="overview">Overview</SectionLink>
        <SectionLink target="field-notes">Field notes</SectionLink>
        <SectionLink target="safeguards">Safeguards</SectionLink>
      </SiteNav>

      <main id="main" tabIndex={-1}>
        <section className="relative overflow-hidden" aria-labelledby="hero-heading">
          <div className={cx(WRAP, 'relative pt-12 text-center sm:pt-20')}>
            <p className="m-0 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-muted">
              <ShieldCheck size={13} aria-hidden="true" className="text-brand" />
              Read-only investigator · Bounded rollback
            </p>
            <h1
              id="hero-heading"
              className="mx-auto mt-5 max-w-4xl text-[40px] leading-[1.05] font-semibold tracking-tight text-balance text-ink sm:text-6xl lg:text-[68px]"
            >
              The agent finds the cause.{' '}
              <span className="font-serif text-[1.1em] font-normal tracking-normal italic">You approve the fix.</span>
            </h1>
            <p className="mx-auto mt-5 mb-0 max-w-2xl text-base leading-7 text-pretty text-ink-muted sm:text-lg sm:leading-8">
              IncidentPilot investigates a failing AWS Lambda deployment, shows you the evidence, and proposes one
              bounded rollback. Nothing changes until a person approves it. Simulation mode runs on your machine with
              no AWS account and no API key.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button variant="primary" href={primary.href}>
                {primary.label}
              </Button>
              <Button variant="secondary" icon={<MonitorPlay size={16} aria-hidden="true" />} onClick={playDemo}>
                Watch the demo
              </Button>
              {/* Sign in lives in the header; this action explains instead of repeating it. */}
              <Button variant="ghost" onClick={() => scrollToSection('how-it-works')}>
                See how it works
              </Button>
            </div>
          </div>
          <div id="demo" tabIndex={-1} className={cx(WRAP, 'relative mt-10 scroll-mt-20 outline-none sm:mt-14')}>
            <WorkbenchPreview />
          </div>
          <div className={cx(WRAP, 'relative pt-2 pb-10')}>
            <FactStrip />
          </div>
        </section>

        <Band id="overview" labelledBy="values-heading">
          <SectionIntro id="values-heading" title="What IncidentPilot does">
            Three jobs, in the order they happen during an incident.
          </SectionIntro>
          <motion.ul className="m-0 mt-8 grid list-none gap-4 p-0 md:grid-cols-3" variants={revealGroup} {...revealOnScroll}>
            {VALUES.map(({ icon: Icon, title, body }) => (
              <motion.li key={title} variants={revealItem} className="rounded-card border border-line bg-surface p-5">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="text-brand" />
                <h3 className="mt-3 text-base font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 mb-0 text-sm leading-6 text-ink-muted">{body}</p>
              </motion.li>
            ))}
          </motion.ul>
        </Band>

        <Band id="how-it-works" labelledBy="how-heading">
          <SectionIntro id="how-heading" title="From first failure to recovery receipt">
            Investigation and execution are separate steps. The part that reasons can only read. The part that changes
            things only acts on a plan a person approved. On AWS they are designed to run as separate workers with
            separate permissions; on your own machine one worker runs both.
          </SectionIntro>
          <motion.ol
            className="m-0 mt-8 grid list-none gap-x-6 gap-y-8 p-0 sm:grid-cols-2 lg:grid-cols-5"
            variants={revealGroup}
            {...revealOnScroll}
          >
            {STEPS.map((step, index) => (
              <motion.li
                key={step.title}
                variants={revealItem}
                className={cx('border-t-2 pt-3', step.kind === 'gate' ? 'border-amber-mark' : 'border-ink')}
              >
                <div className="flex items-center justify-between gap-2">
                  <span aria-hidden="true" className="font-mono text-xs tabular-nums text-ink-faint">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className={cx('rounded-full border px-2 py-0.5 text-[11px] font-medium', STEP_KIND[step.kind].className)}>
                    {STEP_KIND[step.kind].label}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-semibold text-ink">{step.title}</h3>
                <p className="mt-1.5 mb-0 text-sm leading-6 text-ink-muted">{step.body}</p>
              </motion.li>
            ))}
          </motion.ol>
        </Band>

        <Band id="safeguards" labelledBy="safeguards-heading" tint>
          <SectionIntro id="safeguards-heading" title="What it refuses to do">
            An incident tool earns trust by what it will not do at three in the morning. Each case below is covered by
            an automated test.
          </SectionIntro>
          <RefusalFilter value={refusalFilter} onChange={setRefusalFilter} />
          <motion.ul
            className="m-0 mt-4 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4"
            aria-label="Refusal cases"
            variants={revealGroup}
            {...revealOnScroll}
          >
            {REFUSALS.filter((item) => refusalFilter === 'all' || (refusalFilter === 'refused') === (item.tone !== 'awaiting')).map((item) => (
              <motion.li key={item.rule} variants={revealItem} className="flex flex-col rounded-card border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="m-0 text-sm font-semibold text-ink">{item.rule}</h3>
                  <StatusPill tone={item.tone === 'awaiting' ? 'awaiting' : 'attention'}>
                    {item.tone === 'awaiting' ? 'Stopped' : 'Refused'}
                  </StatusPill>
                </div>
                <dl className="m-0 mt-3 flex flex-col gap-2.5 border-t border-line pt-3">
                  <div>
                    <dt className="text-xs font-medium text-ink-muted">What happened</dt>
                    <dd className="m-0 mt-0.5 text-sm leading-6 text-ink">{item.happened}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-ink-muted">Why it stopped</dt>
                    <dd className="m-0 mt-0.5 text-sm leading-6 text-ink">{item.why}</dd>
                  </div>
                </dl>
                <p className="mt-auto mb-0 pt-3 text-[11px] text-ink-muted">
                  Tested in <code className="font-mono break-all">{item.test}</code>
                </p>
              </motion.li>
            ))}
          </motion.ul>
        </Band>

        <Band id="field-notes" labelledBy="notes-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionIntro id="notes-heading" title="Field notes">
              Short notes on how it is built and why, each mapped to behaviour that is in the repository.
            </SectionIntro>
            <a className="text-sm font-medium text-brand underline-offset-4 hover:underline" href={paths.notes}>
              All field notes
            </a>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {NOTES.map((note) => (
              <NoteCard key={note.slug} note={note} />
            ))}
          </div>
        </Band>

        <Band id="status" labelledBy="status-heading" tint>
          <SectionIntro id="status-heading" title="Where it stands today">
            IncidentPilot is early and open source under the MIT licence. This is the honest list.
          </SectionIntro>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-card border border-line bg-surface p-5">
              <h3 className="text-base font-semibold text-ink">Working now</h3>
              <ul className="m-0 mt-3 flex list-none flex-col gap-2.5 p-0">
                {STATUS.works.map((line) => (
                  <li key={line} className="flex gap-2.5 text-sm leading-6 text-ink">
                    <CircleCheck size={16} aria-hidden="true" className="mt-1 shrink-0 text-green-mark" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-card border border-line bg-surface p-5">
              <h3 className="text-base font-semibold text-ink">Not done yet</h3>
              <ul className="m-0 mt-3 flex list-none flex-col gap-2.5 p-0">
                {STATUS.pending.map((line) => (
                  <li key={line} className="flex gap-2.5 text-sm leading-6 text-ink">
                    <CircleDashed size={16} aria-hidden="true" className="mt-1 shrink-0 text-amber-mark" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Band>

        <Band id="faq" labelledBy="faq-heading">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <SectionIntro id="faq-heading" title="Questions people ask first">
              Plain answers, including the ones that are not flattering yet.
            </SectionIntro>
            <div className="divide-y divide-line rounded-card border border-line bg-surface">
              {QUESTIONS.map((item) => (
                <details key={item.q} className="group px-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-ink-muted transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <p className="m-0 pb-4 text-sm leading-6 text-ink-muted">
                    {item.a}
                    {item.note && (
                      <>
                        {' '}
                        <a className="font-medium text-brand underline-offset-4 hover:underline" href={paths.note(item.note)}>
                          Read the field note: {NOTES.find((n) => n.slug === item.note)?.title}
                        </a>
                      </>
                    )}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </Band>

        <RunItYourself />

        <Closing />
      </main>

      <SiteFooter sky />
    </div>
  );
}
