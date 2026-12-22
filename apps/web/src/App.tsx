import { AnimatePresence, motion } from 'motion/react';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';

import { ApiError, api } from './api';
import { useAuth } from './auth';
import { AppShell, TokenControl } from './components/AppShell';
import { ButtonLink } from './components/Button';
import { useDemoRun } from './components/DemoPanel';
import { useIncidentList } from './hooks';
import { pageVariants } from './motion';
import { findNote } from './content/notes';
import { APP_SCREENS, load } from './screens';
import { currentPath, isAppRoute, navigate, parseRoute, paths, useRoute, viewKey } from './router';
import type { Route } from './router';
import type { Capabilities } from './types';

const NEXT_KEY = 'incidentpilot.next';


const Landing = lazy(() => load.landing().then((m) => ({ default: m.Landing })));
const AuthPage = lazy(() => load.auth().then((m) => ({ default: m.AuthPage })));
const NotesIndex = lazy(() => load.notes().then((m) => ({ default: m.NotesIndex })));
const NotePage = lazy(() => load.notes().then((m) => ({ default: m.NotePage })));
const Overview = lazy(() => load.overview().then((m) => ({ default: m.Overview })));
const Workbench = lazy(() => load.workbench().then((m) => ({ default: m.Workbench })));
const Pipelines = lazy(() => load.pipelines().then((m) => ({ default: m.Pipelines })));
const Agents = lazy(() => load.agents().then((m) => ({ default: m.Agents })));
const Performance = lazy(() => load.analytics().then((m) => ({ default: m.Performance })));
const History = lazy(() => load.analytics().then((m) => ({ default: m.History })));
const Playbooks = lazy(() => load.console().then((m) => ({ default: m.Playbooks })));
const Integrations = lazy(() => load.console().then((m) => ({ default: m.Integrations })));
const Settings = lazy(() => load.console().then((m) => ({ default: m.Settings })));
const Inspector = lazy(() => load.inspector().then((m) => ({ default: m.Inspector })));

/** Shown for the moment a screen's file is still downloading. No id, so focus waits for the real heading. */
function ScreenLoading() {
  return <div className="screen-loading" aria-busy="true" aria-label="Loading" />;
}

const TITLES: Record<Route['name'], string> = {
  landing: 'IncidentPilot: the agent finds the cause, you approve the fix',
  signin: 'Sign in | IncidentPilot',
  signup: 'Create an account | IncidentPilot',
  overview: 'Overview | IncidentPilot',
  incidents: 'Incidents | IncidentPilot',
  pipelines: 'Pipelines | IncidentPilot',
  agents: 'AI agents | IncidentPilot',
  performance: 'Performance | IncidentPilot',
  history: 'Execution history | IncidentPilot',
  playbooks: 'Playbooks | IncidentPilot',
  integrations: 'Integrations | IncidentPilot',
  settings: 'Settings | IncidentPilot',
  inspector: 'Collage inspector | IncidentPilot',
  notes: 'Field notes | IncidentPilot',
  note: 'Field notes | IncidentPilot',
  notfound: 'Page not found | IncidentPilot',
};

function titleFor(route: Route): string {
  if (route.name === 'note') {
    const note = findNote(route.slug);
    return note ? `${note.title} | IncidentPilot` : TITLES.notfound;
  }
  return TITLES[route.name];
}

/**
 * Screens swap inside `AnimatePresence mode="wait"`, so the new one mounts
 * only after the old one has left. This ref callback runs at that moment: it
 * resets the scroll position and moves keyboard and screen-reader focus to
 * the new screen's heading. Without it, focus is left on a removed element.
 */
// Null until the first screen mounts: that one keeps the browser's own focus and scroll.
let lastEntered: string | null = null;

function enterView(name: string) {
  return (node: HTMLElement | null) => {
    if (!node || name === lastEntered) return;
    const first = lastEntered === null;
    lastEntered = name;
    if (first) return;
    window.scrollTo(0, 0);
    // A field with autofocus has already claimed focus; leave it there.
    if (node.contains(document.activeElement)) return;
    // A dialog opened while the old screen was leaving (search, say) keeps focus.
    if (document.activeElement?.closest('dialog[open]')) return;
    const find = () => node.querySelector<HTMLElement>('h1') ?? node.querySelector<HTMLElement>('#content, #main');
    const focus = (target: HTMLElement) => {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    const target = find();
    if (target) {
      focus(target);
      return;
    }
    // The screen's file is still downloading: focus its heading once it renders,
    // unless the person has moved focus somewhere else in the meantime.
    const focusedAtStart = document.activeElement;
    const observer = new MutationObserver(() => {
      const found = find();
      if (!found) return;
      observer.disconnect();
      const now = document.activeElement;
      if (now === focusedAtStart || now === document.body || node.contains(now)) focus(found);
    });
    observer.observe(node, { childList: true, subtree: true });
    window.setTimeout(() => observer.disconnect(), 10_000);
  };
}

function ApiUnreachable({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const python = navigator.userAgent.includes('Windows') ? '.venv/Scripts/python' : '.venv/bin/python';
  const needsToken = error.status === 401 || error.code === 'UNAUTHENTICATED';
  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <div className="alert error" role="alert">
          <span aria-hidden="true">!</span>
          {needsToken ? (
            <div className="body">
              <h4>This deployment needs the operator token</h4>
              <p>
                Live mode only answers requests that carry the token the control API printed when it started. Paste it
                here. It is kept in memory for this tab only.
              </p>
              <TokenControl onChange={onRetry} />
            </div>
          ) : (
            <div className="body">
              <h4>Cannot reach the IncidentPilot control API</h4>
              <p>{error.message}</p>
              <p>
                Start it with <code>{python} scripts/run_api.py</code> and the worker with{' '}
                <code>{python} scripts/run_worker.py</code>.
              </p>
              <button type="button" className="button small" onClick={onRetry}>
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

/** Everything behind sign-in. Mounted only with an account, so it owns the polling. */
function SignedInApp({ route }: { route: Route }) {
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [capabilitiesError, setCapabilitiesError] = useState<ApiError | null>(null);
  const list = useIncidentList();
  // Held here so the walkthrough keeps its place when the first incident
  // appears or the person moves between Overview and Incidents.
  const demo = useDemoRun();

  const loadCapabilities = useCallback(() => {
    void api
      .capabilities()
      .then((next) => {
        setCapabilities(next);
        setCapabilitiesError(null);
      })
      .catch((caught: ApiError) => setCapabilitiesError(caught));
  }, []);

  useEffect(loadCapabilities, [loadCapabilities]);

  // Fetch the other app screens once the current one is up, while the browser is idle.
  useEffect(() => {
    const preload = () => APP_SCREENS.forEach((loader) => void loader().catch(() => undefined));
    // Safari has no requestIdleCallback yet; a short delay does the same job there.
    const idle = window.requestIdleCallback as typeof window.requestIdleCallback | undefined;
    if (idle) {
      const id = idle(preload, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 1500);
    return () => clearTimeout(id);
  }, []);

  const awaitingCount = list.items.filter((item) => item.state === 'awaiting_approval').length;

  return (
    <AppShell
      route={route}
      capabilities={capabilitiesError ? null : capabilities}
      checking={!capabilitiesError && !capabilities}
      awaitingCount={awaitingCount}
      incidents={list.items}
    >
      {capabilitiesError ? (
        <ApiUnreachable error={capabilitiesError} onRetry={loadCapabilities} />
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route.name}
            ref={enterView(route.name)}
            className="app-view"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <Suspense fallback={<ScreenLoading />}>
              {route.name === 'incidents' ? (
                <Workbench capabilities={capabilities} list={list} demo={demo} selectedId={route.incidentId} />
              ) : route.name === 'pipelines' ? (
                <Pipelines capabilities={capabilities} list={list} selectedId={route.incidentId} />
              ) : route.name === 'agents' ? (
                <Agents capabilities={capabilities} list={list} />
              ) : route.name === 'performance' ? (
                <Performance capabilities={capabilities} list={list} />
              ) : route.name === 'history' ? (
                <History capabilities={capabilities} list={list} />
              ) : route.name === 'playbooks' ? (
                <Playbooks capabilities={capabilities} />
              ) : route.name === 'integrations' ? (
                <Integrations capabilities={capabilities} />
              ) : route.name === 'settings' ? (
                <Settings capabilities={capabilities} />
              ) : route.name === 'inspector' ? (
                <Inspector capabilities={capabilities} list={list} />
              ) : (
                <Overview capabilities={capabilities} list={list} demo={demo} />
              )}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      )}
    </AppShell>
  );
}

function NotFound() {
  return (
    <main className="not-found" id="main">
      <h1>This page does not exist</h1>
      <p>The address may be mistyped, or the page may have moved.</p>
      <ButtonLink variant="primary" href={paths.landing}>
        Go to the home page
      </ButtonLink>
    </main>
  );
}

export default function App() {
  const route = useRoute();
  const { account } = useAuth();

  // Send people to the right side of the sign-in wall. `replace` keeps the
  // redirect out of history so Back does not bounce.
  const needsSignIn = isAppRoute(route) && !account;
  const alreadySignedIn = (route.name === 'signin' || route.name === 'signup') && account !== null;

  useEffect(() => {
    if (needsSignIn) {
      // Remember where they were going, e.g. a shared incident link. Only an
      // app address is worth remembering: this effect can run again after the
      // address has already become the sign-in page.
      if (isAppRoute(parseRoute(currentPath()))) {
        sessionStorage.setItem(NEXT_KEY, currentPath());
      }
      navigate(paths.signin, { replace: true });
    } else if (alreadySignedIn) {
      const next = sessionStorage.getItem(NEXT_KEY);
      sessionStorage.removeItem(NEXT_KEY);
      navigate(next && isAppRoute(parseRoute(next)) ? next : paths.overview, { replace: true });
    }
    // `route` too: two app addresses in a row while signed out leave
    // `needsSignIn` true throughout, and the second must still redirect.
  }, [needsSignIn, alreadySignedIn, route]);

  useEffect(() => {
    document.title = titleFor(route);
  }, [route]);

  if (needsSignIn || alreadySignedIn) return null;

  if (isAppRoute(route)) return <SignedInApp route={route} />;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={viewKey(route)}
        ref={enterView(viewKey(route))}
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <Suspense fallback={<ScreenLoading />}>
          {route.name === 'landing' && <Landing />}
          {route.name === 'signin' && <AuthPage key="signin" mode="signin" />}
          {route.name === 'signup' && <AuthPage key="signup" mode="signup" />}
          {route.name === 'notes' && <NotesIndex />}
          {route.name === 'note' && (findNote(route.slug) ? <NotePage slug={route.slug} /> : <NotFound />)}
          {route.name === 'notfound' && <NotFound />}
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}
