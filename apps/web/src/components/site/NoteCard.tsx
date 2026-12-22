import { ArrowRight } from 'lucide-react';

import { formatPublished, readingMinutes } from '../../content/notes';
import type { Note } from '../../content/notes';
import { paths } from '../../router';
import { cx } from '../ui/cx';

export function NoteMeta({ note, className }: { note: Note; className?: string }) {
  return (
    <p className={cx('m-0 flex items-center gap-3 text-xs text-ink-muted', className)}>
      <time dateTime={note.published}>{formatPublished(note.published)}</time>
      <span aria-hidden="true" className="size-0.5 rounded-full bg-ink-faint" />
      <span>{readingMinutes(note)} min read</span>
    </p>
  );
}

/**
 * One field note in a list. The whole card is the link target (the title's
 * link is stretched over it).
 */
export function NoteCard({ note, heading: Heading = 'h3' }: { note: Note; heading?: 'h2' | 'h3' }) {
  return (
    <article className="group relative flex flex-col gap-2 rounded-card border border-line bg-surface p-5 hover:border-line-strong">
      <NoteMeta note={note} />
      <Heading className="text-base leading-6 font-semibold text-ink">
        <a
          className="text-ink no-underline after:absolute after:inset-0 after:content-[''] group-hover:text-brand"
          href={paths.note(note.slug)}
        >
          {note.title}
        </a>
      </Heading>
      <p className="m-0 text-sm leading-6 text-ink-muted">{note.summary}</p>
      {/* The title's link already covers the card; this only shows that it does. */}
      <span aria-hidden="true" className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-medium text-brand">
        Read note
        <ArrowRight size={14} strokeWidth={2} />
      </span>
    </article>
  );
}
