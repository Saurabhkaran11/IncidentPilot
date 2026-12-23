'use client';

import { motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { api } from '../api';
import type { ApiError } from '../api';
import { useAuth } from '../auth';
import { AppShell } from '../components/AppShell';
import { useDemoRun } from '../components/DemoPanel';
import { useIncidentList } from '../hooks';
import { pageVariants } from '../motion';
import { currentPath, isAppRoute, navigate, parseRoute, paths, useRoute } from '../router';
import type { Capabilities } from '../types';
import { ApiUnreachable } from './ApiUnreachable';
import { WorkbenchContext } from './context';
import { enterView } from './enterView';

/** Where a signed-out visitor was heading, so sign-in can take them there. */
export const NEXT_KEY = 'incidentpilot.next';

/** The screens behind sign-in, fetched in the background once the current one is up. */
const OTHER_SCREENS = [
  paths.overview,
  paths.incidents,
  paths.pipelines,
  paths.agents,
  paths.performance,
  paths.history,
  paths.playbooks,
  paths.integrations,
  paths.settings,
  paths.inspector,
  paths.connect,
];

/** Everything behind sign-in. Mounted only with an account, so it owns the polling. */
function SignedInWorkbench({ children }: { children: ReactNode }) {
  const route = useRoute();
  const router = useRouter();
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
    const preload = () => OTHER_SCREENS.forEach((path) => router.prefetch(path));
    // Safari has no requestIdleCallback yet; a short delay does the same job there.
    const idle = window.requestIdleCallback as typeof window.requestIdleCallback | undefined;
    if (idle) {
      const id = idle(preload, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 1500);
    return () => clearTimeout(id);
  }, [router]);

  const value = useMemo(() => ({ capabilities, list, demo }), [capabilities, list, demo]);
  const awaitingCount = list.items.filter((item) => item.state === 'awaiting_approval').length;

  return (
    <WorkbenchContext value={value}>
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
          // Keyed by screen, not by address: moving between incidents inside
          // Incidents keeps the same wrapper. Leaving animations between
          // screens were dropped when each screen became its own route.
          <motion.div
            key={route.name}
            ref={enterView(route.name)}
            className="app-view"
            variants={pageVariants}
            initial="initial"
            animate="animate"
          >
            {children}
          </motion.div>
        )}
      </AppShell>
    </WorkbenchContext>
  );
}

/** The wall in front of every /app address. */
export function WorkbenchLayout({ children }: { children: ReactNode }) {
  const { account } = useAuth();
  const route = useRoute();
  const signedOut = account === null;

  // `replace` keeps the redirect out of history so Back does not bounce.
  useEffect(() => {
    if (!signedOut) return;
    // Remember where they were going, e.g. a shared incident link. Only an
    // app address is worth remembering: this effect can run again after the
    // address has already become the sign-in page.
    if (isAppRoute(parseRoute(currentPath()))) sessionStorage.setItem(NEXT_KEY, currentPath());
    navigate(paths.signin, { replace: true });
    // `route` too: two app addresses in a row while signed out leave
    // `signedOut` true throughout, and the second must still redirect.
  }, [signedOut, route]);

  if (signedOut) return null;
  return <SignedInWorkbench>{children}</SignedInWorkbench>;
}
