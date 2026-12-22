'use client';

import { useEffect } from 'react';
import type { ReactNode } from 'react';

import { useAuth } from '../auth';
import { isAppRoute, navigate, parseRoute, paths } from '../router';
import { NEXT_KEY } from '../workbench/WorkbenchLayout';

/**
 * Sign-in and sign-up are for people without an account. Someone who already
 * has one goes where they were heading, or to Overview. `replace` keeps the
 * redirect out of history so Back does not bounce.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { account } = useAuth();
  const signedIn = account !== null;

  useEffect(() => {
    if (!signedIn) return;
    const next = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
    navigate(next && isAppRoute(parseRoute(next)) ? next : paths.overview, { replace: true });
  }, [signedIn]);

  // Nothing shows while the redirect happens.
  if (signedIn) return null;
  return children;
}
