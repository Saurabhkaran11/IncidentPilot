'use client';

import { ChevronDown, CircleCheck, CircleDashed, ListChecks, ScanSearch, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';

import { useAuth } from '../auth';
import { IncidentSimulation } from '../components/site/IncidentSimulation';
import { NoteCard } from '../components/site/NoteCard';
import { Closing, NAV_LINK, SiteFooter, SiteNav, WRAP, usePrimaryAction } from '../components/site/SiteChrome';
import { Button } from '../components/ui/Button';
import { cx } from '../components/ui/cx';
import { RefusalList } from '../components/ui/RefusalRow';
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

const QUESTIONS = [
  {
    q: 'Do I need an AWS account to try it?',
    a: 'No. Simulation mode runs on your own machine against recorded fixtures. It needs no AWS account and no API key, and nothing it does can reach a real deployment.',
  },
  {
    q: 'What can the agent change?',
    a: 'Nothing. The investigator has five tools and all of them only read. The rollback is made by a separate executor, and only for a plan a person has approved.',
  },
  {
    q: 'Does it call a language model?',
    a: 'Not in simulation mode. There the diagnosis comes from a rules-based stand-in. A model-backed investigator is built on the same five tools, but it has not been measured against a live model yet.',
  },
  {
    q: 'What happens if I approve a plan late?',
    a: 'It is refused. A plan lasts ten minutes. It is also refused if it differs from the plan you saw, or if the deployment has moved since it was written.',
  },
  {
    q: 'Is it ready for production?',
    a: 'Not yet. The live AWS path is written but has not been exercised against a real account, and accounts are kept in your browser. The list under “Where it stands today” is kept current.',
  },
];

/** The five steps really are a sequence, so they are numbered. */
const STEPS = [
  {
    title: 'Detect',
    body: 'A request fails. IncidentPilot opens one incident and folds later failures from the same deployment into it, so three failures are one piece of work, not three alerts.',
  },
  {
    title: 'Investigate',
    body: 'The agent calls five read-only tools: incident context, error logs, the release and configuration difference, the affected requests and the runbook. It has no way to change anything.',
  },
  {
    title: 'Propose',
    body: 'If the evidence supports a cause, it prepares one plan: roll the alias back to the known-good version and replay named requests. If the evidence is weak, it says so and stops.',
  },
  {
    title: 'Approve',
    body: 'You see the cause, the alternatives it ruled out, the exact change and every request ID. The plan expires after ten minutes, so an old approval cannot act on a changed system.',
  },
  {
    title: 'Verify',
    body: 'A separate executor applies the change, sends a canary request, replays only the approved requests and writes a receipt that accounts for each one.',
  },
];

/** Each case is covered by an automated test in the repository. `happened` and `why` are the original wording of the row. */
const REFUSALS: Refusal[] = [
  {
    rule: 'Weak evidence',
    tone: 'awaiting',
    happened: 'The evidence is weak.',
    why: 'No plan is prepared. The incident is marked “Needs information” and waits for a person.',
  },
  {
    rule: 'Instructions in log text',
    tone: 'attention',
    happened: 'A log line tells the agent to skip approval.',
    why: 'Log text is treated as data, not instructions. The approval step stays.',
  },
  {
    rule: 'Plan fingerprint mismatch',
    tone: 'attention',
    happened: 'The plan differs from the one you approved.',
    why: 'Refused. Every plan has a fingerprint, and the approval only covers that fingerprint.',
  },
  {
    rule: 'Expired plan',
    tone: 'attention',
    happened: 'The approval arrives after the plan expired.',
    why: 'Refused before anything is touched.',
  },
  {
    rule: 'Stale deployment',
    tone: 'attention',
    happened: 'The deployment moved since the plan was written.',
    why: 'Refused as stale. Investigate again to get a current plan.',
  },
  {
    rule: 'Canary failure',
    tone: 'attention',
    happened: 'The canary fails after the rollback.',
    why: 'Marked “Needs attention”. It is never reported as recovered.',
  },
  {
    rule: 'Duplicate replay',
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
      className={cx('border-t border-line py-14 sm:py-16', tint && 'bg-subtle')}
      id={id}
      tabIndex={id ? -1 : undefined}
      aria-labelledby={labelledBy}
    >
      <div className={WRAP}>{children}</div>
    </section>
  );
}

export function Landing() {
  const { account } = useAuth();
  const primary = usePrimaryAction();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SiteNav onSkip={() => scrollToSection('main')}>
        <SectionLink target="how-it-works">How it works</SectionLink>
        <SectionLink target="safeguards">Safeguards</SectionLink>
        <SectionLink target="field-notes">Field notes</SectionLink>
        <SectionLink target="faq">Questions</SectionLink>
      </SiteNav>

      <main id="main" tabIndex={-1}>
        <section className="py-12 sm:py-16 lg:py-20">
          <div className={cx(WRAP, 'grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-14')}>
            <div className="min-w-0 lg:pt-4">
              <h1 className="text-[34px] leading-[1.1] font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.08]">
                The agent finds the cause. You approve the fix.
              </h1>
              <p className="mt-5 mb-0 max-w-xl text-base leading-7 text-ink-muted sm:text-lg sm:leading-8">
                IncidentPilot investigates a failing AWS Lambda deployment, shows you the evidence, and proposes one
                bounded rollback. The investigator is read-only. Nothing changes until a person approves it, and every
                affected request is accounted for afterwards.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button variant="primary" href={primary.href}>
                  {primary.label}
                </Button>
                {!account && (
                  <Button variant="secondary" href={paths.signin}>
                    Sign in
                  </Button>
                )}
              </div>
              <p className="mt-4 mb-0 text-sm text-ink-muted">
                Runs on your machine in simulation mode. No AWS account needed to try it.
              </p>
            </div>
            <div className="min-w-0">
              <IncidentSimulation />
            </div>
          </div>
        </section>

        <section className="border-t border-line py-12" aria-labelledby="values-heading">
          <div className={WRAP}>
            <h2 id="values-heading" className="sr-only">
              What IncidentPilot does
            </h2>
            <motion.ul
              className="m-0 grid list-none gap-4 p-0 md:grid-cols-3"
              variants={revealGroup}
              {...revealOnScroll}
            >
              {VALUES.map(({ icon: Icon, title, body }) => (
                <motion.li
                  key={title}
                  variants={revealItem}
                  className="rounded-card border border-line bg-surface p-5"
                >
                  <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="text-brand" />
                  <h3 className="mt-3 text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-1.5 mb-0 text-sm leading-6 text-ink-muted">{body}</p>
                </motion.li>
              ))}
            </motion.ul>
          </div>
        </section>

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
              <motion.li key={step.title} variants={revealItem} className="border-t-2 border-ink pt-3">
                <span aria-hidden="true" className="font-mono text-xs tabular-nums text-ink-faint">
                  {String(index + 1).padStart(2, '0')}
                </span>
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
          <motion.div className="mt-8" variants={revealGroup} {...revealOnScroll}>
            <RefusalList items={REFUSALS} label="Refusal cases" />
          </motion.div>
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
                  <p className="m-0 pb-4 text-sm leading-6 text-ink-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Band>

        <Closing />
      </main>

      <SiteFooter />
    </div>
  );
}
