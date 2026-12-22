import { ArrowRight } from 'lucide-react';
import { useInView } from 'motion/react';
import { useRef } from 'react';

import { formatPublished, readingMinutes } from '../../content/notes';
import type { Note } from '../../content/notes';
import { paths } from '../../router';
import { NoteArt } from './NoteArt';

export function NoteMeta({ note }: { note: Note }) {
  return (
    <p className="note-meta">
      <time dateTime={note.published}>{formatPublished(note.published)}</time>
      <span>{readingMinutes(note)} min read</span>
    </p>
  );
}

/**
 * One field note in a list. The whole card is the link target (the title's
 * link is stretched over it), and the diagram on its cover settles in the
 * first time the card scrolls into view.
 */
export function NoteCard({
  note,
  heading: Heading = 'h3',
  layout = 'stacked',
}: {
  note: Note;
  heading?: 'h2' | 'h3';
  layout?: 'stacked' | 'row';
}) {
  const card = useRef<HTMLElement>(null);
  const seen = useInView(card, { once: true, amount: 0.35 });

  return (
    <article ref={card} className={`note-card ${layout}${seen ? '' : ' await-draw'}`}>
      <div className="note-cover">
        <NoteArt kind={note.art} />
      </div>
      <div className="note-card-body">
        <NoteMeta note={note} />
        <Heading>
          <a href={paths.note(note.slug)}>{note.title}</a>
        </Heading>
        <p>{note.summary}</p>
        {/* The title's link already covers the card; this only shows that it does. */}
        <span className="note-read" aria-hidden="true">
          Read note
          <ArrowRight size={16} strokeWidth={2} />
        </span>
      </div>
    </article>
  );
}
