'use client';

import { MotionConfig } from 'motion/react';
import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';

import { CAPABILITIES_PATH, INCIDENTS_PATH, startEarly } from '../src/api';
import { AuthProvider } from '../src/auth';
import { RouterBridge, currentPath, isAppRoute, parseRoute } from '../src/router';
import { SESSION_KEY } from '../src/storageKeys';

// As soon as the browser has this file, a signed-in person on a workbench
// address starts the first API requests, so the screen doesn't wait for them.
if (typeof window !== 'undefined') {
  let signedIn = false;
  try {
    signedIn = Boolean(window.localStorage.getItem(SESSION_KEY));
  } catch {
    /* storage blocked: the app shows sign-in as usual */
  }
  const hash = window.location.hash;
  const route = parseRoute(hash.startsWith('#/') ? hash : currentPath());
  if (signedIn && isAppRoute(route)) startEarly([CAPABILITIES_PATH, INCIDENTS_PATH]);
}

const noop = () => () => undefined;

/** False on the server and during hydration, true in the browser afterwards. */
function useMounted(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/**
 * The providers every route shares. Screens still render in the browser only
 * (they read localStorage, window and the address as they start), so nothing
 * below this renders on the server yet. Server rendering comes with real
 * server-side accounts.
 */
export function Providers({ children }: { children: ReactNode }) {
  const mounted = useMounted();
  return (
    // "user" drops transform and layout animation for people who ask their
    // system for reduced motion; opacity changes remain.
    <MotionConfig reducedMotion="user">
      <RouterBridge />
      {mounted ? <AuthProvider>{children}</AuthProvider> : null}
    </MotionConfig>
  );
}
