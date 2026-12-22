'use client';

import { ArrowLeft } from 'lucide-react';

import { NoteCard, NoteMeta } from '../components/site/NoteCard';
import { Ambient, Glass } from '../components/site/Glass';
import { NoteArt } from '../components/site/NoteArt';
import { Closing, SiteFooter, SiteNav } from '../components/site/SiteChrome';
import { NOTES, findNote } from '../content/notes';
import type { Block } from '../content/notes';
import { paths } from '../router';

function focusMain() {
  document.getElementById('main')?.focus();
}

function NotesNav({ current }: { current: boolean }) {
  return (
    <SiteNav onSkip={focusMain}>
      <a className="site-nav-link" href={paths.landing}>
        Product
      </a>
      <a className="site-nav-link" href={paths.notes} aria-current={current ? 'page' : undefined}>
        Field notes
      </a>
    </SiteNav>
  );
}

export function NotesIndex() {
  return (
    <div className="site">
      <NotesNav current />
      <main id="main" tabIndex={-1}>
        <section className="page-hero">
          <Ambient />
          <div className="site-wrap">
            <h1>Field notes</h1>
            <p className="hero-lede">
              Short notes on how IncidentPilot is built and why. Each one describes behaviour that is in the
              repository today, and says so where something is unfinished.
            </p>
          </div>
        </section>
        <section className="band" aria-label="All field notes">
          <div className="site-wrap notes-list">
            {NOTES.map((note) => (
              <NoteCard key={note.slug} note={note} heading="h2" layout="row" />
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
  if (block.kind === 'h2') return <h2>{block.text}</h2>;
  if (block.kind === 'list') {
    return (
      <ul>
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  return <p>{block.text}</p>;
}

/** `slug` must name an existing note; the note route returns 404 for any other slug. */
export function NotePage({ slug }: { slug: string }) {
  const note = findNote(slug);
  if (!note) return null;
  const others = NOTES.filter((other) => other.slug !== slug);

  return (
    <div className="site">
      <NotesNav current={false} />
      <main id="main" tabIndex={-1}>
        <article>
          <header className="page-hero note-hero">
            <Ambient />
            <div className="site-wrap">
              <a className="back-link" href={paths.notes}>
                <ArrowLeft size={16} aria-hidden="true" />
                All field notes
              </a>
              <h1>{note.title}</h1>
              <p className="hero-lede">{note.summary}</p>
              <NoteMeta note={note} />
              <Glass className="bezel note-banner">
                <NoteArt kind={note.art} />
              </Glass>
            </div>
          </header>
          <div className="site-wrap note-body">
            {note.body.map((block, index) => (
              <BodyBlock key={index} block={block} />
            ))}
          </div>
        </article>

        <section className="band band-tint" aria-labelledby="more-notes-heading">
          <div className="site-wrap">
            <div className="band-intro wide">
              <h2 id="more-notes-heading">More field notes</h2>
            </div>
            <div className="notes-pair">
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
