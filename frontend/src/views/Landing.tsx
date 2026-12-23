'use client';

import { Play } from 'lucide-react';

import { PLAY_DEMO_EVENT } from '../components/site/IncidentSimulation';
import { SampleReceipt } from '../components/site/SampleReceipt';
import { NAV_LINK, SiteFooter, SiteNav, WRAP, usePrimaryAction } from '../components/site/SiteChrome';
import { WorkbenchPreview } from '../components/site/WorkbenchPreview';
import { Connect, Setup } from '../components/site/landing/Connect';
import { HowItWorks } from '../components/site/landing/HowItWorks';
import { Opening } from '../components/site/landing/Opening';
import { Questions } from '../components/site/landing/Questions';
import { Refusals } from '../components/site/landing/Refusals';
import { H2, Section, SectionLink, scrollToSection } from '../components/site/landing/Section';
import { Security } from '../components/site/landing/Security';
import { Status } from '../components/site/landing/Status';
import { Button } from '../components/ui/Button';
import { paths } from '../router';

/** Scroll to the worked example and play it from the first failure. */
function playExample() {
  scrollToSection('example');
  window.dispatchEvent(new Event(PLAY_DEMO_EVENT));
}

/** The worked example: the scripted incident inside the workbench frame, labelled simulated, pausing at the plan. */
function Example() {
  return (
    <Section
      id="example"
      title="A worked example"
      intro="A scripted incident, simulated in your browser. It stops at the plan and waits for you to approve or reject it."
      stacked
      surface
    >
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button variant="secondary" icon={<Play size={15} aria-hidden="true" />} onClick={playExample}>
          Play the example
        </Button>
        <p className="m-0 text-sm text-ink-muted">Nothing here calls a real AWS account.</p>
      </div>
      <WorkbenchPreview />
    </Section>
  );
}

/** The recovery receipt: a simulated receipt in which one request did not recover. */
function Receipt() {
  return (
    <Section
      id="receipt"
      title="The recovery receipt"
      intro="Every recovery ends with a receipt that lists each request by its ID, including the ones that did not recover."
    >
      <SampleReceipt variant="partial" />
    </Section>
  );
}

/** The last word on the page: one sentence and the main action. Not a numbered section. */
function ClosingAction({ href, label }: { href: string; label: string }) {
  return (
    <section aria-labelledby="closing-heading" className="py-16 sm:py-24">
      <div className={WRAP}>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 id="closing-heading" className={H2}>
              Bring one Lambda service and its details.
            </h2>
            <p className="mt-3 mb-0 text-base leading-7 text-ink-muted">
              The setup checks each value and generates the config and policies for review. It does not connect yet.
            </p>
          </div>
          <Button variant="primary" href={href} className="h-11 px-5 text-[15px]">
            {label}
          </Button>
        </div>
      </div>
    </section>
  );
}

export function Landing() {
  const connect = usePrimaryAction('connect');

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SiteNav onSkip={() => scrollToSection('main')}>
        <SectionLink target="example">Example</SectionLink>
        <SectionLink target="how-it-works">How it works</SectionLink>
        <SectionLink target="security">Security</SectionLink>
        <SectionLink target="faq">Questions</SectionLink>
        <a className={NAV_LINK} href={paths.notes}>
          Field notes
        </a>
      </SiteNav>

      <main id="main" tabIndex={-1} className="outline-none">
        <Opening />
        <Example />
        <HowItWorks />
        <Refusals />
        <Connect />
        <Security />
        <Receipt />
        <Setup href={connect.href} />
        <Status />
        <Questions />
        <ClosingAction href={connect.href} label={connect.label} />
      </main>

      <SiteFooter />
    </div>
  );
}
