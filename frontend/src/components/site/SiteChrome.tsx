import { Menu, ShieldCheck, X } from 'lucide-react';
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
export function SiteNav({ children, onSkip, sky = false }: { children?: ReactNode; onSkip: () => void; sky?: boolean }) {
  const { account } = useAuth();
  const primary = usePrimaryAction();
  // Below 768px the section links live in a menu; "Sign in" stays in the bar.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Over the sky the bar is clear at the top of the page and turns to frosted glass once the page scrolls.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!sky) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [sky]);
  const glass = scrolled || menuOpen;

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
      <header
        className={cx(
          'sticky top-0 z-30 border-b transition-[background-color,border-color,backdrop-filter] duration-200',
          !sky
            ? 'border-line bg-canvas'
            : glass
              ? 'border-white/60 bg-surface/90 supports-[backdrop-filter]:bg-surface/65 supports-[backdrop-filter]:backdrop-blur-md'
              : 'border-transparent bg-transparent',
        )}
      >
        <div className={cx(WRAP, 'max-sm:px-4')}>
          <div className="flex h-14 items-center justify-between gap-2 sm:gap-4">
            <Wordmark href={paths.landing} />
            <nav
              aria-label="Primary"
              className={cx('hidden items-center gap-1 md:flex', sky && 'rounded-full border border-white/70 bg-surface/50 px-2 py-1.5 backdrop-blur-md [&>*]:rounded-full [&>*]:px-4')}
            >
              {children}
            </nav>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              {!account && (
                <a className={cx(NAV_LINK, 'inline-block whitespace-nowrap max-sm:px-2')} href={paths.signin}>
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
          <div id={menuId} hidden={!menuOpen} className={cx('border-t border-line md:hidden', sky ? 'bg-surface/80' : 'bg-canvas')}>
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
      <h2 className="mb-4 text-sm font-semibold text-ink">{title}</h2>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm">{children}</ul>
    </div>
  );
}

const FOOTER_LINK = 'text-ink-muted no-underline hover:text-ink hover:underline';

/** The project's public repository. */
export const REPO_URL = 'https://github.com/Saurabhkaran11/IncidentPilot';

/**
 * PLACEHOLDER links: these pages and accounts do not exist yet. They are kept
 * in one place so they can be filled in once the design is settled.
 */
const TODO_LINK = '#';

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  const external = href.startsWith('http');
  return (
    <li>
      <a className={FOOTER_LINK} href={href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
        {children}
        {external && <span className="sr-only"> (opens in a new tab)</span>}
      </a>
    </li>
  );
}

/**
 * The year the pages were built, so the server and the browser render the same
 * text; the browser then moves it on if the visitor's clock is in a later year.
 */
const BUILD_YEAR = 2026;
function useCopyrightYear() {
  const [year, setYear] = useState(BUILD_YEAR);
  useEffect(() => {
    setYear(Math.max(BUILD_YEAR, new Date().getFullYear()));
  }, []);
  return year;
}

/** Small brand marks for the social links. Decorative: each link carries its own name. */
const SOCIAL: { name: string; href: string; path: string }[] = [
  {
    name: 'IncidentPilot on GitHub',
    href: REPO_URL,
    path: 'M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z',
  },
  {
    name: 'IncidentPilot on X',
    href: TODO_LINK,
    path: 'M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z',
  },
  {
    name: 'IncidentPilot on YouTube',
    href: TODO_LINK,
    path: 'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z',
  },
];

/**
 * "Stay in the loop". PLACEHOLDER: no mail service is connected, so the form
 * sends and stores nothing. Submitting it says so.
 */
function StayInTheLoop() {
  const [notice, setNotice] = useState('');
  const emailId = useId();
  return (
    <div className="grid gap-6 border-b border-line py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-start">
      <div>
        <h2 className="m-0 text-xl font-semibold tracking-tight text-ink">Stay in the loop</h2>
        <p className="mt-1.5 mb-0 text-sm text-ink-muted">New releases, field notes and the occasional write-up. No spam.</p>
      </div>
      <div>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            setNotice('Sign-up is not connected yet, so nothing was sent or saved.');
          }}
        >
          <label htmlFor={emailId} className="sr-only">
            Your email
          </label>
          <input
            id={emailId}
            type="email"
            required
            autoComplete="email"
            placeholder="Your email"
            className="h-10 min-w-0 flex-1 rounded-control border border-line-control bg-surface px-3 text-sm text-ink placeholder:text-ink-faint"
          />
          <Button type="submit" variant="primary">
            Subscribe
          </Button>
        </form>
        <p className="mt-2 mb-0 text-xs text-ink-muted" aria-live="polite">
          {notice || 'Sign-up is not connected yet. Once it is, you can unsubscribe at any time.'}{' '}
          {!notice && (
            <a className="text-ink-muted underline underline-offset-2 hover:text-ink" href={TODO_LINK}>
              Privacy policy
            </a>
          )}
        </p>
      </div>
    </div>
  );
}

export function SiteFooter({ sky = false }: { sky?: boolean } = {}) {
  const { account } = useAuth();
  const year = useCopyrightYear();
  return (
    <footer className={cx('border-t', sky ? 'border-white/60 bg-surface/60 backdrop-blur-md' : 'border-line bg-canvas')}>
      <div className={WRAP}>
        <StayInTheLoop />
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 py-10 md:grid-cols-4">
          <FooterColumn title="Product">
            <FooterLink href={paths.landing}>Overview</FooterLink>
            <FooterLink href={`${paths.landing}#how-it-works`}>How it works</FooterLink>
            <FooterLink href={`${paths.landing}#safeguards`}>Safeguards</FooterLink>
            <FooterLink href={`${paths.landing}#status`}>Where it stands today</FooterLink>
            <FooterLink href={`${paths.landing}#run-it`}>Run it yourself</FooterLink>
            <FooterLink href={TODO_LINK}>Changelog</FooterLink>
          </FooterColumn>
          <FooterColumn title="Field notes">
            <FooterLink href={paths.notes}>All field notes</FooterLink>
            {NOTES.map((note) => (
              <FooterLink key={note.slug} href={paths.note(note.slug)}>
                {note.title}
              </FooterLink>
            ))}
          </FooterColumn>
          <FooterColumn title="Open source">
            <FooterLink href={REPO_URL}>Source code</FooterLink>
            <FooterLink href={`${REPO_URL}/blob/main/LICENSE`}>MIT licence</FooterLink>
            <FooterLink href={`${REPO_URL}/issues`}>Report an issue</FooterLink>
            <FooterLink href={TODO_LINK}>Security</FooterLink>
            <FooterLink href={TODO_LINK}>Privacy policy</FooterLink>
          </FooterColumn>
          <FooterColumn title="Account and support">
            {account ? (
              <FooterLink href={paths.overview}>Open your dashboard</FooterLink>
            ) : (
              <>
                <FooterLink href={paths.signin}>Sign in</FooterLink>
                <FooterLink href={paths.signup}>Create account</FooterLink>
              </>
            )}
            <FooterLink href={`${paths.landing}#faq`}>FAQ</FooterLink>
            <FooterLink href={TODO_LINK}>Contact us</FooterLink>
            <FooterLink href={TODO_LINK}>Status page</FooterLink>
          </FooterColumn>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-6">
          <div className="flex flex-wrap items-center gap-3">
            <Wordmark href={paths.landing} />
            <p className="m-0 text-sm text-ink-muted">
              © {year} IncidentPilot. Evidence first, approval always. Open source under the MIT licence.
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-muted">
              <ShieldCheck size={13} aria-hidden="true" className="text-brand" />
              Open source · MIT
            </span>
          </div>
          <ul className="m-0 flex list-none items-center gap-1 p-0">
            {SOCIAL.map((item) => (
              <li key={item.name}>
                <a
                  href={item.href}
                  aria-label={item.href.startsWith('http') ? `${item.name} (opens in a new tab)` : item.name}
                  {...(item.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-control text-ink-muted hover:bg-subtle hover:text-ink"
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="currentColor">
                    <path d={item.path} />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
