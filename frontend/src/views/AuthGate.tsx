'use client';

import { useEffect } from 'react';
import type { ReactNode } from 'react';

import { useAuth } from '../auth';
import { isAppRoute, navigate, parseRoute, paths, safeNext } from '../router';
import { NEXT_KEY } from '../workbench/WorkbenchLayout';

/**
 * Sign-in and sign-up are for people without an account. Someone who already
 * has one goes where they were heading, or to Overview. Where they were
 * heading is a `?next=` in the address (a link such as the landing page's
 * /signup?next=/app/connect), else the app address they were turned away
 * from. A `?next=` that is not an in-app path is ignored (see safeNext).
 * `replace` keeps the redirect out of history so Back does not bounce.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { account } = useAuth();
  const signedIn = account !== null;

  useEffect(() => {
    if (!signedIn) return;
    const remembered = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
    const query = new URLSearchParams(window.location.search);
    const next = query.has('next')
      ? safeNext(query.get('next'))
      : remembered && isAppRoute(parseRoute(remembered))
        ? remembered
        : null;
    navigate(next ?? paths.overview, { replace: true });
  }, [signedIn]);

  // Nothing shows while the redirect happens.
  if (signedIn) return null;
  return children;
}
