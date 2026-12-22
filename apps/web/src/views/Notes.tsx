'use client';

import { ArrowLeft } from 'lucide-react';

import { NoteCard, NoteMeta } from '../components/site/NoteCard';
import { Closing, NAV_LINK, SiteFooter, SiteNav, WRAP } from '../components/site/SiteChrome';
import { cx } from '../components/ui/cx';
import { NOTES, findNote } from '../content/notes';
import type { Block } from '../content/notes';
import { paths } from '../router';

function focusMain() {
  document.getElementById('main')?.focus();
}

function NotesNav({ current }: { current: boolean }) {
  return (
    <SiteNav onSkip={focusMain}>
      <a className={NAV_LINK} href={paths.landing}>
        Product
      </a>
      <a className={NAV_LINK} href={paths.notes} aria-current={current ? 'page' : undefined}>
        Field notes
      </a>
    </SiteNav>
  );
}

export function NotesIndex() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <NotesNav current />
      <main id="main" tabIndex={-1}>
        <section className="pt-14 pb-10 sm:pt-20">
          <div className={WRAP}>
            <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Field notes</h1>
            <p className="mt-4 mb-0 max-w-2xl text-base leading-7 text-ink-muted sm:text-lg">
              Short notes on how IncidentPilot is built and why. Each one describes behaviour that is in the
              repository today, and says so where something is unfinished.
            </p>
          </div>
        </section>
        <section className="pb-16" aria-label="All field notes">
          <div className={cx(WRAP, 'grid gap-4 md:grid-cols-2 lg:grid-cols-3')}>
            {NOTES.map((note) => (
              <NoteCard key={note.slug} note={note} heading="h2" />
            ))}
          </div>
        </section>
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}

function BodyBlock({ block }: { block: Block }) {
  if (block.kind === 'h2') {
    return <h2 className="mt-10 mb-0 text-xl font-semibold tracking-tight text-ink">{block.text}</h2>;
  }
  if (block.kind === 'list') {
    return (
      <ul className="m-0 mt-4 list-disc space-y-2 pl-5 text-base leading-7 text-ink">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  return <p className="mt-4 mb-0 text-base leading-7 text-ink">{block.text}</p>;
}

/** `slug` must name an existing note; the note route returns 404 for any other slug. */
export function NotePage({ slug }: { slug: string }) {
  const note = findNote(slug);
  if (!note) return null;
  const others = NOTES.filter((other) => other.slug !== slug);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <NotesNav current={false} />
      <main id="main" tabIndex={-1}>
        <article>
          <header className="pt-12 pb-8 sm:pt-16">
            <div className={WRAP}>
              <div className="max-w-2xl">
                <a className="inline-flex items-center gap-1.5 text-sm font-medium text-brand no-underline hover:underline" href={paths.notes}>
                  <ArrowLeft size={16} aria-hidden="true" />
                  All field notes
                </a>
                <h1 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-ink sm:text-4xl">{note.title}</h1>
                <p className="mt-4 mb-0 text-lg leading-7 text-ink-muted">{note.summary}</p>
                <NoteMeta note={note} className="mt-4" />
              </div>
            </div>
          </header>
          <div className={WRAP}>
            <div className="max-w-2xl border-t border-line pt-2 pb-16">
              {note.body.map((block, index) => (
                <BodyBlock key={index} block={block} />
              ))}
            </div>
          </div>
        </article>

        <section className="border-t border-line bg-subtle py-14" aria-labelledby="more-notes-heading">
          <div className={WRAP}>
            <h2 id="more-notes-heading" className="text-2xl font-semibold tracking-tight text-ink">
              More field notes
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {others.map((other) => (
                <NoteCard key={other.slug} note={other} />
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
