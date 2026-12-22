'use client';

import dashboardShot from '../assets/dashboard.jpg';
import { ChevronDown, ListChecks, ScanSearch, ShieldCheck } from 'lucide-react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { Fragment, useRef } from 'react';
import type { CSSProperties } from 'react';

import { useAuth } from '../auth';
import { ButtonLink } from '../components/Button';
import { Ambient, Glass } from '../components/site/Glass';
import { IncidentSimulation } from '../components/site/IncidentSimulation';
import { NoteCard } from '../components/site/NoteCard';
import { Closing, SiteFooter, SiteNav, usePrimaryAction } from '../components/site/SiteChrome';
import { NOTES } from '../content/notes';
import { EASE_OUT, EASE_REVEAL, revealGroup, revealItem, revealOnScroll, usePrefersReducedMotion } from '../motion';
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

/** The value columns fade and lift as they enter the viewport, 0.08s apart. */
const valuesStagger = { animate: { transition: { staggerChildren: 0.08 } } };
const valueRise = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_REVEAL } },
};

/** The product card settles into place over the wave: no spring, no overshoot. */
const cardSettle = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT, delay: 0.15 } },
};

const HEADLINE = 'The agent finds the cause. You approve the fix.';

/** Figures taken from the code: the tool list, the plan lifetime, the refusal tests. */
const FACTS = [
  { value: '5', label: 'read-only tools the investigator can call' },
  { value: '10 min', label: 'before an unapproved plan expires' },
  { value: '7', label: 'refusal cases, each with an automated test' },
  { value: '0', label: 'changes made without a person approving' },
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

/** Each row is covered by an automated test in the repository. */
const REFUSALS = [
  {
    when: 'The evidence is weak',
    then: 'No plan is prepared. The incident is marked “Needs information” and waits for a person.',
  },
  {
    when: 'A log line tells the agent to skip approval',
    then: 'Log text is treated as data, not instructions. The approval step stays.',
  },
  {
    when: 'The plan differs from the one you approved',
    then: 'Refused. Every plan has a fingerprint, and the approval only covers that fingerprint.',
  },
  {
    when: 'The approval arrives after the plan expired',
    then: 'Refused before anything is touched.',
  },
  {
    when: 'The deployment moved since the plan was written',
    then: 'Refused as stale. Investigate again to get a current plan.',
  },
  {
    when: 'The canary fails after the rollback',
    then: 'Marked “Needs attention”. It is never reported as recovered.',
  },
  {
    when: 'A request was already replayed',
    then: 'It is not sent a second time.',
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
    <button type="button" className="site-nav-link" onClick={() => scrollToSection(target)}>
      {children}
    </button>
  );
}

function Steps() {
  const list = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: list, offset: ['start 0.75', 'end 0.6'] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, restDelta: 0.001 });

  return (
    <motion.ol className="steps" ref={list} variants={revealGroup} {...revealOnScroll}>
      <motion.span className="steps-progress" style={{ scaleY: progress }} aria-hidden="true" />
      {STEPS.map((step, index) => (
        <motion.li key={step.title} variants={revealItem}>
          <span className="steps-number" aria-hidden="true">
            {index + 1}
          </span>
          <h3>{step.title}</h3>
          <p>{step.body}</p>
        </motion.li>
      ))}
    </motion.ol>
  );
}

/** The product picture tilts up into place as it is scrolled into view. */
function Showcase() {
  const frame = useRef<HTMLElement>(null);
  const still = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'start 0.3'] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const scale = useTransform(progress, [0, 1], [0.9, 1]);
  const rotateX = useTransform(progress, [0, 1], [14, 0]);
  const y = useTransform(progress, [0, 1], [56, 0]);

  return (
    <figure className="shot" ref={frame}>
      <motion.div className="shot-tilt" style={still ? undefined : { scale, rotateX, y }}>
        <Glass className="bezel">
          <img
            src={typeof dashboardShot === 'string' ? dashboardShot : dashboardShot.src}
            width={2560}
            height={1600}
            loading="lazy"
            decoding="async"
            alt="The IncidentPilot dashboard: one plan waiting for a decision with a Review plan button, a bar showing one incident awaiting approval and one recovered, and a table of recent incidents."
          />
        </Glass>
      </motion.div>
      <figcaption>The dashboard in simulation mode, with sample incidents.</figcaption>
    </figure>
  );
}

export function Landing() {
  const { account } = useAuth();
  const primary = usePrimaryAction();

  return (
    <div className="site">
      <SiteNav onSkip={() => scrollToSection('main')}>
        <SectionLink target="how-it-works">How it works</SectionLink>
        <SectionLink target="safeguards">Safeguards</SectionLink>
        <SectionLink target="field-notes">Field notes</SectionLink>
        <SectionLink target="faq">Questions</SectionLink>
      </SiteNav>

      <main id="main" tabIndex={-1}>
        <section className="values" aria-labelledby="values-heading">
          <h2 id="values-heading" className="visually-hidden">
            What IncidentPilot does
          </h2>
          <motion.ul
            className="values-grid"
            variants={valuesStagger}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, amount: 0.3 }}
          >
            {VALUES.map(({ icon: Icon, title, body }) => (
              <motion.li key={title} variants={valueRise}>
                <span className="values-icon" aria-hidden="true">
                  <Icon size={24} strokeWidth={1.5} />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </motion.li>
            ))}
          </motion.ul>
        </section>

        <section className="hero">
          {/* The indigo band: a wave along its top edge, a shallow curve along its bottom. */}
          <div className="hero-backdrop" aria-hidden="true">
            <svg className="hero-wave" viewBox="0 0 1440 160" preserveAspectRatio="none" focusable="false">
              <path d="M0 160V44C250 -8 520 8 770 72S1230 150 1440 104V160Z" />
            </svg>
            <div className="hero-fill">
              <Ambient />
            </div>
          </div>
          <div className="site-wrap hero-grid">
            <div className="hero-copy">
              <h1 className="hero-title">
                {HEADLINE.split(' ').map((word, index) => (
                  <Fragment key={index}>
                    <span className="word" style={{ '--i': index } as CSSProperties}>
                      {word}
                    </span>{' '}
                  </Fragment>
                ))}
              </h1>
              <p className="hero-lede rise" style={{ '--i': 0 } as CSSProperties}>
                IncidentPilot investigates a failing AWS Lambda deployment, shows you the evidence, and proposes one
                bounded rollback. Nothing changes until a person approves it, and every affected request is accounted
                for afterwards.
              </p>
              <div className="hero-actions rise" style={{ '--i': 1 } as CSSProperties}>
                <ButtonLink variant="on-dark" size="large" href={primary.href}>
                  {primary.label}
                </ButtonLink>
                {!account && (
                  <ButtonLink variant="ghost" size="large" className="on-dark-ghost" href={paths.signin}>
                    Sign in
                  </ButtonLink>
                )}
              </div>
              <p className="hero-note rise" style={{ '--i': 2 } as CSSProperties}>
                Runs on your machine in simulation mode. No AWS account needed to try it.
              </p>
            </div>
            <motion.div className="hero-card" variants={cardSettle} initial="initial" animate="animate">
              <IncidentSimulation />
            </motion.div>
          </div>
          <div className="site-wrap">
            <Glass className="facts rise" style={{ '--i': 3 } as CSSProperties}>
              <dl>
                {FACTS.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </Glass>
          </div>
        </section>

        <section className="band" id="how-it-works" tabIndex={-1} aria-labelledby="how-heading">
          <div className="site-wrap band-grid">
            <motion.div className="band-intro" variants={revealGroup} {...revealOnScroll}>
              <motion.h2 variants={revealItem} id="how-heading">From first failure to recovery receipt</motion.h2>
              <motion.p variants={revealItem}>
                Investigation and execution are separate steps. The part that reasons can only read. The part that
                changes things only acts on a plan a person approved. On AWS they are designed to run as separate
                workers with separate permissions; on your own machine one worker runs both.
              </motion.p>
            </motion.div>
            <Steps />
          </div>
        </section>

        <section className="band band-night" aria-labelledby="showcase-heading">
          <Ambient />
          <div className="site-wrap">
            <motion.div className="band-intro wide" variants={revealGroup} {...revealOnScroll}>
              <motion.h2 variants={revealItem} id="showcase-heading">The decision that needs you comes first</motion.h2>
              <motion.p variants={revealItem}>
                The dashboard opens on the plans waiting for a person, then shows where every other incident stands.
              </motion.p>
            </motion.div>
            <Showcase />
          </div>
        </section>

        <section className="band" id="safeguards" tabIndex={-1} aria-labelledby="safeguards-heading">
          <div className="site-wrap">
            <motion.div className="band-intro wide" variants={revealGroup} {...revealOnScroll}>
              <motion.h2 variants={revealItem} id="safeguards-heading">What it refuses to do</motion.h2>
              <motion.p variants={revealItem}>An incident tool earns trust by what it will not do at three in the morning.</motion.p>
            </motion.div>
            <motion.dl className="refusals" variants={revealGroup} {...revealOnScroll}>
              {REFUSALS.map((row) => (
                <motion.div key={row.when} variants={revealItem}>
                  <dt>{row.when}</dt>
                  <dd>{row.then}</dd>
                </motion.div>
              ))}
            </motion.dl>
          </div>
        </section>

        <section className="band band-tint" id="field-notes" tabIndex={-1} aria-labelledby="notes-heading">
          <div className="site-wrap">
            <motion.div className="band-intro wide split" variants={revealGroup} {...revealOnScroll}>
              <motion.div variants={revealItem}>
                <h2 id="notes-heading">Field notes</h2>
                <p>Short notes on how it is built and why, each mapped to behaviour that is in the repository.</p>
              </motion.div>
              <motion.a className="text-link" href={paths.notes} variants={revealItem}>
                All field notes
              </motion.a>
            </motion.div>
            <div className="notes-feature">
              <NoteCard note={NOTES[0]} />
              <div className="notes-side">
                {NOTES.slice(1).map((note) => (
                  <NoteCard key={note.slug} note={note} layout="row" />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="band" id="status" tabIndex={-1} aria-labelledby="status-heading">
          <div className="site-wrap">
            <motion.div className="band-intro wide" variants={revealGroup} {...revealOnScroll}>
              <motion.h2 variants={revealItem} id="status-heading">Where it stands today</motion.h2>
              <motion.p variants={revealItem}>IncidentPilot is early and open source under the MIT licence. This is the honest list.</motion.p>
            </motion.div>
            <div className="status-grid">
              <div>
                <h3>Working now</h3>
                <ul className="status-list works">
                  {STATUS.works.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Not done yet</h3>
                <ul className="status-list pending">
                  {STATUS.pending.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="band band-tint" id="faq" tabIndex={-1} aria-labelledby="faq-heading">
          <div className="site-wrap band-grid">
            <motion.div className="band-intro" variants={revealGroup} {...revealOnScroll}>
              <motion.h2 variants={revealItem} id="faq-heading">Questions people ask first</motion.h2>
              <motion.p variants={revealItem}>Plain answers, including the ones that are not flattering yet.</motion.p>
            </motion.div>
            <div className="faq">
              {QUESTIONS.map((item) => (
                <details key={item.q}>
                  <summary>
                    <span>{item.q}</span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <Closing />
      </main>

      <SiteFooter />
    </div>
  );
}
