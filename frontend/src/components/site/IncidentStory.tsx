/**
 * The landing page's story: one incident in six chapters. The text scrolls and
 * the panel beside it follows. On a phone each chapter carries its own panel.
 *
 * ILLUSTRATIVE DATA -- nothing here calls the API.
 */
import { useEffect, useRef, useState } from 'react';

import { cx } from '../ui/cx';

type Tone = 'plain' | 'ok' | 'bad' | 'wait';

const CHAPTERS: { tab: string; title: string; body: string; failed: string; done: number; rows: [string, string, Tone][] }[] = [
  {
    tab: 'Change',
    title: 'It looked like any other release.',
    body: 'One setting changes in a document processor and version 7 ships. The deployment succeeds. Nothing suggests a problem.',
    failed: '0',
    done: 1,
    rows: [['Alias live', 'version 6 → 7', 'plain'], ['Changed setting', 'RESULTS_TABLE', 'plain'], ['Deployment', 'Succeeded', 'ok']],
  },
  {
    tab: 'Failure',
    title: 'Then customer requests stopped completing.',
    body: 'The new version points at a table its role cannot write to. Each request was saved first, so the work is not lost, but it is not done. One incident opens, not three alerts.',
    failed: '3',
    done: 2,
    rows: [['invoice-a', 'AccessDenied', 'bad'], ['invoice-b', 'AccessDenied', 'bad'], ['invoice-c', 'AccessDenied', 'bad']],
  },
  {
    tab: 'Evidence',
    title: 'An agent reads the evidence. It cannot touch anything.',
    body: 'Five read-only tools: incident context, error logs, the release difference, affected requests and the runbook. In simulation, a rules-based stand-in plays the agent.',
    failed: '3',
    done: 3,
    rows: [['Wrong results table in version 7', 'Supported', 'ok'], ['Permissions narrowed', 'Ruled out', 'plain'], ['Execution role', 'Unchanged', 'plain']],
  },
  {
    tab: 'Decision',
    title: 'One plan. One person. One exact change.',
    body: 'Nothing moves until someone approves. The plan expires after ten minutes and is refused if the system has changed since it was written.',
    failed: '3',
    done: 4,
    rows: [['Roll back', 'version 7 → 6', 'plain'], ['Requests to replay', '3', 'plain'], ['Decision', 'Waiting for you', 'wait']],
  },
  {
    tab: 'Check',
    title: 'A rollback is not yet a recovery.',
    body: 'A separate executor moves the alias. A test request must then run on version 6 and leave a matching result before anything is trusted.',
    failed: '3',
    done: 5,
    rows: [['Alias points at version 6', 'Passed', 'ok'], ['Test request ran on version 6', 'Passed', 'ok'], ['Result hash matches', 'Passed', 'ok']],
  },
  {
    tab: 'Receipt',
    title: 'Every request, accounted for.',
    body: 'Only the approved requests are replayed, and the receipt lists each one. Anything unresolved would be listed too.',
    failed: '0',
    done: 6,
    rows: [['invoice-a', 'Completed', 'ok'], ['invoice-b', 'Completed', 'ok'], ['invoice-c', 'Completed', 'ok']],
  },
];

const TONE: Record<Tone, string> = {
  plain: 'border-line bg-subtle text-ink',
  ok: 'border-green-line bg-green-soft text-green',
  bad: 'border-red-line bg-red-soft text-red',
  wait: 'border-amber-line bg-amber-soft text-amber',
};

/** The progress bar's segments, warm to green as the incident moves to recovery. */
const SEGMENT = ['bg-brand', 'bg-red-mark', 'bg-brand', 'bg-amber-mark', 'bg-green-mark', 'bg-green-mark'];

function Panel({ index }: { index: number }) {
  const chapter = CHAPTERS[index];
  return (
    <div className="rounded-[28px] border border-white bg-surface/80 p-4 shadow-raised backdrop-blur-md sm:p-6">
      <ol aria-hidden="true" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {CHAPTERS.map((item, i) => (
          <li
            key={item.tab}
            className={cx('rounded-full px-3 py-1.5 text-xs font-medium', i === index ? 'bg-action text-on-action' : 'bg-subtle text-ink-muted')}
          >
            {item.tab}
          </li>
        ))}
      </ol>
      <dl className="m-0 mt-5 grid grid-cols-2 gap-4">
        <div>
          <dt className="text-xs text-ink-muted">Failed requests</dt>
          <dd className="m-0 text-3xl font-semibold tabular-nums text-ink">{chapter.failed}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Chapter</dt>
          <dd className="m-0 text-3xl font-semibold tabular-nums text-ink">{chapter.done} of 6</dd>
        </div>
      </dl>
      <div aria-hidden="true" className="mt-4 grid grid-cols-6 gap-1">
        {SEGMENT.map((colour, i) => (
          <span key={i} className={cx('h-2.5 rounded-full', i < chapter.done ? colour : 'bg-subtle')} />
        ))}
      </div>
      <ul className="m-0 mt-5 flex list-none flex-col gap-2 p-0">
        {chapter.rows.map(([name, value, tone]) => (
          <li key={name} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 text-sm text-ink">
            <span>{name}</span>
            <span className={cx('rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', TONE[tone])}>{value}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 mb-0 text-xs text-ink-muted">Simulated example</p>
    </div>
  );
}

export function IncidentStory() {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // The chapter crossing the middle of the screen is the current one.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.chapter));
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    list.current?.querySelectorAll('[data-chapter]').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mt-6 grid gap-x-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <ol ref={list} className="m-0 list-none p-0">
        {CHAPTERS.map((chapter, i) => (
          <li key={chapter.tab} data-chapter={i} className="flex flex-col justify-center py-10 lg:min-h-[80vh]">
            <p className="m-0 text-sm font-semibold text-brand">
              Chapter {i + 1} · {chapter.tab}
            </p>
            <h3 className="mt-2 mb-0 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-4xl">{chapter.title}</h3>
            <p className="mt-4 mb-0 max-w-md text-base leading-7 text-ink-muted">{chapter.body}</p>
            <div className="mt-6 lg:hidden">
              <Panel index={i} />
            </div>
          </li>
        ))}
      </ol>
      <div className="hidden lg:block">
        <div className="sticky top-24 flex min-h-[70vh] items-center">
          <div className="w-full">
            <Panel index={active} />
          </div>
        </div>
      </div>
    </div>
  );
}
