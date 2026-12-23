import type { ReactNode } from 'react';

import { NAV_LINK, WRAP } from '../SiteChrome';
import { cx } from '../../ui/cx';

/** Scrolls to a section and moves keyboard focus with it, so the next Tab continues from there. */
export function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  target.focus({ preventScroll: true });
}

/** A header link to a section of the landing page. */
export function SectionLink({ target, children }: { target: string; children: string }) {
  return (
    <button type="button" className={NAV_LINK} onClick={() => scrollToSection(target)}>
      {children}
    </button>
  );
}

/** A quiet text link that scrolls to a section, used in the opening's link stack. */
export function QuietLink({ target, children }: { target: string; children: string }) {
  return (
    <button
      type="button"
      className="cursor-pointer border-0 bg-transparent p-0 text-left text-[15px] font-[480] text-ink-muted underline-offset-4 hover:text-ink hover:underline"
      onClick={() => scrollToSection(target)}
    >
      {children}
    </button>
  );
}

/** The type every section heading shares: Figtree at about 560, native spacing. */
export const H2 = 'm-0 text-[1.75rem] leading-[1.15] font-[560] text-balance text-ink sm:text-[2.125rem]';
export const H3 = 'm-0 text-base leading-6 font-[560] text-ink';

/**
 * One section of the landing page: a labelled region with an id the header
 * and footer link to. The heading and its one-line answer sit in the narrow
 * left column and the evidence beside it; `stacked` puts the evidence under
 * the heading instead, for wide content such as the worked example.
 */
export function Section({
  id,
  title,
  intro,
  stacked = false,
  surface = false,
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  stacked?: boolean;
  surface?: boolean;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={headingId}
      className={cx('scroll-mt-14 py-16 outline-none sm:py-24', surface && 'border-y border-line bg-surface')}
    >
      <div
        className={cx(
          WRAP,
          'grid gap-x-14 gap-y-8',
          !stacked && 'lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]',
        )}
      >
        <div className={cx('min-w-0', stacked && 'max-w-2xl')}>
          <h2 id={headingId} className={H2}>
            {title}
          </h2>
          {intro && <p className="mt-4 mb-0 max-w-[46ch] text-base leading-7 text-pretty text-ink-muted">{intro}</p>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
