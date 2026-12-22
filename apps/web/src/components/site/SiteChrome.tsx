import { Menu, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useAuth } from '../../auth';
import { NOTES } from '../../content/notes';
import { paths } from '../../router';
import { Wordmark } from '../Wordmark';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';

/** The page width every public section shares. */
export const WRAP = 'mx-auto w-full max-w-[1180px] px-5 sm:px-8';

/** A text link in the header, in the same type as the header's buttons. */
export const NAV_LINK =
  'cursor-pointer rounded-control border-0 bg-transparent px-2.5 py-1.5 text-sm font-medium text-ink-muted no-underline hover:bg-subtle hover:text-ink aria-[current=page]:text-ink';

/** Where the main call to action goes depends on whether someone is signed in. */
export function usePrimaryAction(): { href: string; label: string } {
  const { account } = useAuth();
  return account
    ? { href: paths.overview, label: 'Open your dashboard' }
    : { href: paths.signup, label: 'Create account' };
}

/**
 * The header shared by the landing page, the field notes and the sign-in and
 * sign-up pages. `children` are the page's own links (section links on the
 * home page, page links elsewhere).
 */
export function SiteNav({ children, onSkip }: { children?: ReactNode; onSkip: () => void }) {
  const { account } = useAuth();
  const primary = usePrimaryAction();
  // Below 768px the section links live in a menu; "Sign in" stays in the bar.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      toggleRef.current?.focus();
    };
    // Widening the window past the breakpoint shows the full nav, so close the menu.
    const media = window.matchMedia('(min-width: 768px)');
    const onChange = () => media.matches && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    media.addEventListener('change', onChange);
    return () => {
      document.removeEventListener('keydown', onKey);
      media.removeEventListener('change', onChange);
    };
  }, [menuOpen]);

  return (
    <>
      <button type="button" className="skip-link" onClick={onSkip}>
        Skip to content
      </button>
      <header className="sticky top-0 z-30 border-b border-line bg-canvas">
        <div className={WRAP}>
          <div className="flex h-14 items-center justify-between gap-4">
            <Wordmark href={paths.landing} />
            <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
              {children}
            </nav>
            <div className="flex items-center gap-2">
              {!account && (
                <a className={cx(NAV_LINK, 'inline-block')} href={paths.signin}>
                  Sign in
                </a>
              )}
              <Button variant="primary" size="sm" href={primary.href}>
                {primary.label}
              </Button>
              {children && (
                <button
                  ref={toggleRef}
                  type="button"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control border border-line-control bg-surface text-ink hover:bg-subtle md:hidden"
                  aria-expanded={menuOpen}
                  aria-controls={menuId}
                  aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                  onClick={() => setMenuOpen((open) => !open)}
                >
                  {menuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
                </button>
              )}
            </div>
          </div>
        </div>
        {children && (
          <div id={menuId} hidden={!menuOpen} className="border-t border-line bg-canvas md:hidden">
            {menuOpen && (
              <nav
                aria-label="Sections"
                className={cx(WRAP, 'flex flex-col gap-0.5 py-2 [&>*]:py-2.5 [&>*]:text-left')}
                // Choosing a link closes the menu; the page then scrolls or navigates.
                onClick={() => setMenuOpen(false)}
              >
                {children}
              </nav>
            )}
          </div>
        )}
      </header>
    </>
  );
}

/** The last band of every public page: one sentence and one action. */
export function Closing() {
  const primary = usePrimaryAction();
  return (
    <section className="pb-16 pt-4" aria-labelledby="closing-heading">
      <div className={WRAP}>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-card border border-line bg-surface px-6 py-6">
          <div>
            <h2 id="closing-heading" className="text-xl font-semibold tracking-tight text-ink">
              Run an incident end to end in a few minutes.
            </h2>
            <p className="mt-1 mb-0 text-sm text-ink-muted">Simulation mode needs no AWS account and no API key.</p>
          </div>
          <Button variant="primary" href={primary.href}>
            {primary.label}
          </Button>
        </div>
      </div>
    </section>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-ink">{title}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">{children}</ul>
    </div>
  );
}

const FOOTER_LINK = 'text-ink-muted no-underline hover:text-ink hover:underline';

export function SiteFooter() {
  const { account } = useAuth();
  return (
    <footer className="border-t border-line bg-canvas">
      <div className={cx(WRAP, 'grid gap-10 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]')}>
        <div>
          <Wordmark href={paths.landing} />
          <p className="mt-3 mb-0 max-w-xs text-sm text-ink-muted">Evidence first, approval always.</p>
        </div>
        <nav aria-label="Footer" className="grid gap-8 sm:grid-cols-3">
          <FooterColumn title="Product">
            <li>
              <a className={FOOTER_LINK} href={paths.landing}>
                Overview
              </a>
            </li>
            <li>
              <a className={FOOTER_LINK} href={paths.notes}>
                Field notes
              </a>
            </li>
          </FooterColumn>
          <FooterColumn title="Field notes">
            {NOTES.map((note) => (
              <li key={note.slug}>
                <a className={FOOTER_LINK} href={paths.note(note.slug)}>
                  {note.title}
                </a>
              </li>
            ))}
          </FooterColumn>
          <FooterColumn title="Account">
            {account ? (
              <li>
                <a className={FOOTER_LINK} href={paths.overview}>
                  Open your dashboard
                </a>
              </li>
            ) : (
              <>
                <li>
                  <a className={FOOTER_LINK} href={paths.signin}>
                    Sign in
                  </a>
                </li>
                <li>
                  <a className={FOOTER_LINK} href={paths.signup}>
                    Create account
                  </a>
                </li>
              </>
            )}
          </FooterColumn>
        </nav>
      </div>
      <div className={cx(WRAP, 'border-t border-line py-5')}>
        <p className="m-0 text-xs text-ink-muted">Open source under the MIT licence.</p>
      </div>
    </footer>
  );
}
