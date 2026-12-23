/**
 * Routing for the whole app, on real URLs (`/app/incidents/<id>`).
 *
 * Each screen is its own App Router route (app/(marketing), app/(auth),
 * app/(workbench)). This module keeps the small API the components already
 * use (`paths`, `parseRoute`, `navigate`, `useRoute`, `onRouteChange`) and
 * runs it on Next's router: <RouterBridge> (mounted once, in
 * app/providers.tsx) hands Next's router to `navigate()`, announces every
 * route change, keeps ordinary `<a href="/...">` clicks inside the app, and
 * rewrites old `#/...` addresses from the hash-routing days to their path.
 */

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo } from 'react';

import type { Route } from './routeMatch';
import { parseRoute } from './routeMatch';

// The pure route matching lives in routeMatch.ts (no Next imports, so tests can load it).
export type { Route } from './routeMatch';
export { isAppRoute, parseRoute, safeNext } from './routeMatch';

/** Two addresses are the same screen when this matches. Each note is its own screen. */
export function viewKey(route: Route): string {
  return route.name === 'note' ? `note:${route.slug}` : route.name;
}

export const paths = {
  landing: '/',
  signin: '/signin',
  signup: '/signup',
  overview: '/app',
  incidents: '/app/incidents',
  incident: (id: string) => `/app/incidents/${id}`,
  receipt: (id: string) => `/app/incidents/${id}/receipt`,
  pipelines: '/app/pipelines',
  pipeline: (id: string) => `/app/pipelines/${id}`,
  agents: '/app/agents',
  performance: '/app/performance',
  history: '/app/history',
  playbooks: '/app/playbooks',
  integrations: '/app/integrations',
  settings: '/app/settings',
  inspector: '/app/inspector',
  /** The Connect a product setup wizard (a preview). */
  connect: '/app/connect',
  notes: '/notes',
  note: (slug: string) => `/notes/${slug}`,
} as const;

/** Fired on window whenever the route may have changed: navigate(), links, back and forward. */
export const ROUTE_EVENT = 'incidentpilot:route';

function announce(): void {
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/** The current address as a path, e.g. `/app/incidents/inc_123`. */
export function currentPath(): string {
  return window.location.pathname || '/';
}

type NextRouter = ReturnType<typeof useRouter>;
let nextRouter: NextRouter | null = null;

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  const target = to.replace(/^#/, '') || '/';
  if (target === currentPath()) {
    // Announced even when the address is unchanged, so anything waiting on
    // the route (focus, closing a drawer) still runs.
    announce();
    return;
  }
  if (!nextRouter) {
    window.location.assign(target);
    return;
  }
  // The new pathname is announced by RouterBridge once Next has rendered it.
  if (options.replace) nextRouter.replace(target);
  else nextRouter.push(target);
}

/** Calls `listener` after every route change. Returns the unsubscribe function. */
export function onRouteChange(listener: () => void): () => void {
  window.addEventListener(ROUTE_EVENT, listener);
  return () => window.removeEventListener(ROUTE_EVENT, listener);
}

function onDocumentClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = (event.target as Element | null)?.closest?.('a[href]');
  if (!(anchor instanceof HTMLAnchorElement)) return;
  if (anchor.target && anchor.target !== '_self') return;
  if (anchor.hasAttribute('download') || anchor.origin !== window.location.origin) return;
  const href = anchor.getAttribute('href') ?? '';
  if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/v1/')) return;
  event.preventDefault();
  // Keep the query: links such as /signup?next=... carry where to go afterwards.
  navigate(anchor.pathname + anchor.search + anchor.hash);
}

/** Mounted once, in app/providers.tsx. Renders nothing. */
export function RouterBridge(): null {
  const router = useRouter();
  const pathname = usePathname();
  nextRouter = router;

  useEffect(() => {
    // An old `#/...` address: replace it with its path (Next then applies
    // any redirect, such as /incidents/<id> to /app/incidents/<id>).
    if (window.location.hash.startsWith('#/')) router.replace(window.location.hash.slice(1));
    document.addEventListener('click', onDocumentClick);
    return () => document.removeEventListener('click', onDocumentClick);
  }, [router]);

  useEffect(() => {
    announce();
  }, [pathname]);

  return null;
}

export function useRoute(): Route {
  const pathname = usePathname() ?? '/';
  return useMemo(() => parseRoute(pathname), [pathname]);
}
