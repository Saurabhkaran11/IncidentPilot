import { usePrimaryAction } from '../SiteChrome';
import { StatusPill } from '../../ui/StatusPill';
import { Button } from '../../ui/Button';
import { QuietLink } from './Section';

/**
 * The opening, in the "sentence" layout: one plain sentence across the row,
 * with the alias change set inline where a speaker would pause. Under it, the
 * context on the left, a small worked example in the middle and the one main
 * action on the right, with short links stacked in a quiet corner under it.
 * On phones the sentence stays whole above the example.
 */
export function Opening() {
  const connect = usePrimaryAction('connect');
  return (
    <section
      id="opening"
      tabIndex={-1}
      aria-labelledby="opening-heading"
      className="mx-auto grid w-full max-w-[1180px] scroll-mt-14 grid-cols-1 gap-x-[clamp(1.25rem,3vw,3rem)] gap-y-8 px-5 pt-14 pb-16 outline-none [grid-template-areas:'title'_'work'_'context'_'action'] sm:px-8 sm:pt-20 sm:pb-24 lg:min-h-[min(88svh,52rem)] lg:content-center lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)_minmax(0,2fr)] lg:gap-y-12 lg:[grid-template-areas:'title_title_title'_'context_work_action']"
    >
      <h1
        id="opening-heading"
        className="m-0 max-w-[22ch] [overflow-wrap:anywhere] text-[clamp(2.1rem,5.6vw,4.6rem)] leading-[1.06] font-[560] text-balance text-ink [grid-area:title] lg:max-w-[24ch]"
      >
        When a Lambda release breaks, IncidentPilot finds the cause and rolls the alias back,{' '}
        <span
          data-inline-example
          className="inline-block rounded-control border border-line-strong bg-surface px-[0.32em] py-[0.08em] align-[0.12em] font-mono text-[0.5em] leading-none font-medium whitespace-nowrap text-ink"
        >
          <span aria-hidden="true">live v7 → v6</span>
          <span className="sr-only">alias live from version 7 to version 6</span>
        </span>
        , once a person approves the plan.
      </h1>

      <p className="m-0 max-w-[38ch] self-start text-[17px] leading-7 text-pretty text-ink-muted [grid-area:context]">
        It reads the logs and the release difference, prepares one bounded rollback with the requests to replay, and
        changes nothing until the plan is approved.
      </p>

      <figure className="m-0 min-w-0 self-start [grid-area:work]" aria-labelledby="opening-example-caption">
        <div className="rounded-card border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <code className="font-mono text-xs text-ink-muted" translate="no">
              inc_3X8PZ6WD0B
            </code>
            <StatusPill tone="awaiting">Awaiting approval</StatusPill>
          </div>
          <div className="px-4 py-4">
            <p className="m-0 text-[15px] leading-6 font-[560] text-ink">Document processor is failing after version 7</p>
            <dl className="m-0 mt-3 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm leading-6">
              <dt className="text-ink-muted">Cause</dt>
              <dd className="m-0 text-ink">Version 7 writes to a table the function cannot access.</dd>
              <dt className="text-ink-muted">Change</dt>
              <dd className="m-0 font-mono text-[13px] text-ink">alias live v7 → v6</dd>
              <dt className="text-ink-muted">Replay</dt>
              <dd className="m-0 font-mono text-[13px] break-words text-ink">invoice-a, invoice-b, invoice-c</dd>
              <dt className="text-ink-muted">Lifetime</dt>
              <dd className="m-0 text-ink">10 minutes to decide</dd>
            </dl>
          </div>
        </div>
        <figcaption id="opening-example-caption" className="mt-2.5 text-xs leading-5 text-ink-muted">
          Example incident · Simulated. The same incident runs below, step by step.
        </figcaption>
      </figure>

      <div className="flex flex-col items-start gap-6 self-start [grid-area:action] lg:items-end lg:text-right">
        <Button variant="primary" href={connect.href} className="h-11 px-5 text-[15px]">
          {connect.label}
        </Button>
        <nav aria-label="On this page" className="flex flex-col items-start gap-2.5 lg:items-end">
          <QuietLink target="example">See the example</QuietLink>
          <QuietLink target="how-it-works">How a recovery runs</QuietLink>
          <QuietLink target="security">Permissions</QuietLink>
        </nav>
      </div>
    </section>
  );
}
