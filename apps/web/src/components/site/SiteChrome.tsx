import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { useAuth } from '../../auth';
import { NOTES } from '../../content/notes';
import { paths } from '../../router';
import { ButtonLink } from '../Button';
import { Wordmark } from '../Wordmark';
import { Ambient, Glass } from './Glass';

/** Where the main call to action goes depends on whether someone is signed in. */
export function usePrimaryAction(): { href: string; label: string } {
  const { account } = useAuth();
  return account
    ? { href: paths.overview, label: 'Open your dashboard' }
    : { href: paths.signup, label: 'Create account' };
}

/**
 * The sticky, frosted navigation bar shared by the public pages. `children`
 * are the page's own links (section links on the home page, page links
 * elsewhere).
 */
export function SiteNav({ children, onSkip }: { children: ReactNode; onSkip: () => void }) {
  const { account } = useAuth();
  const primary = usePrimaryAction();
  // The bar's bottom edge appears once the page has moved under it.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <button type="button" className="skip-link" onClick={onSkip}>
        Skip to content
      </button>
      <header className={`site-nav${scrolled ? ' scrolled' : ''}`}>
        <div className="site-wrap">
          <div className="site-nav-inner">
            <Wordmark href={paths.landing} />
            <nav aria-label="Primary" className="site-nav-sections">
              {children}
            </nav>
            <div className="site-nav-actions">
              {!account && (
                <a className="site-nav-link" href={paths.signin}>
                  Sign in
                </a>
              )}
              <ButtonLink variant="primary" size="small" href={primary.href}>
                {primary.label}
              </ButtonLink>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}

/** The last band of every public page: one sentence and one action, on glass. */
export function Closing() {
  const primary = usePrimaryAction();
  return (
    <section className="closing" aria-labelledby="closing-heading">
      <Ambient />
      <div className="site-wrap">
        <Glass className="closing-inner">
          <div>
            <h2 id="closing-heading">Run an incident end to end in a few minutes.</h2>
            <p>Simulation mode needs no AWS account and no API key.</p>
          </div>
          <ButtonLink variant="on-dark" size="large" href={primary.href}>
            {primary.label}
          </ButtonLink>
        </Glass>
      </div>
    </section>
  );
}

export function SiteFooter() {
  const { account } = useAuth();
  return (
    <footer className="site-footer">
      <div className="site-wrap site-footer-inner">
        <div className="site-footer-brand">
          <Wordmark href={paths.landing} />
          <p>Evidence first, approval always.</p>
        </div>
        <nav aria-label="Footer" className="site-footer-columns">
          <div>
            <h2>Product</h2>
            <ul>
              <li>
                <a href={paths.landing}>Overview</a>
              </li>
              <li>
                <a href={paths.notes}>Field notes</a>
              </li>
            </ul>
          </div>
          <div>
            <h2>Field notes</h2>
            <ul>
              {NOTES.map((note) => (
                <li key={note.slug}>
                  <a href={paths.note(note.slug)}>{note.title}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Account</h2>
            <ul>
              {account ? (
                <li>
                  <a href={paths.overview}>Open your dashboard</a>
                </li>
              ) : (
                <>
                  <li>
                    <a href={paths.signin}>Sign in</a>
                  </li>
                  <li>
                    <a href={paths.signup}>Create account</a>
                  </li>
                </>
              )}
            </ul>
          </div>
        </nav>
      </div>
      <div className="site-wrap site-footer-base">
        <p>Open source under the MIT licence.</p>
      </div>
    </footer>
  );
}
