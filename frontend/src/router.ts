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

export type Route =
  | { name: 'landing' }
  | { name: 'signin' }
  | { name: 'signup' }
  | { name: 'overview' }
  | { name: 'incidents'; incidentId: string | null }
  | { name: 'pipelines'; incidentId: string | null }
  | { name: 'receipt'; incidentId: string }
  | { name: 'agents' }
  | { name: 'performance' }
  | { name: 'history' }
  | { name: 'playbooks' }
  | { name: 'integrations' }
  | { name: 'settings' }
  | { name: 'inspector' }
  | { name: 'connect' }
  | { name: 'notes' }
  | { name: 'note'; slug: string }
  | { name: 'notfound' };

/** Accepts a path (`/app/incidents`) or an old hash address (`#/app/incidents`). */
export function parseRoute(address: string): Route {
  const path = address.replace(/^#/, '').replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
  if (path === '/') return { name: 'landing' };
  if (path === '/signin') return { name: 'signin' };
  if (path === '/signup') return { name: 'signup' };
  if (path === '/notes') return { name: 'notes' };
  if (path === '/app') return { name: 'overview' };
  if (path === '/app/incidents') return { name: 'incidents', incidentId: null };
  if (path === '/app/pipelines') return { name: 'pipelines', incidentId: null };
  if (path === '/app/agents') return { name: 'agents' };
  if (path === '/app/performance') return { name: 'performance' };
  if (path === '/app/history') return { name: 'history' };
  if (path === '/app/playbooks') return { name: 'playbooks' };
  if (path === '/app/integrations') return { name: 'integrations' };
  if (path === '/app/settings') return { name: 'settings' };
  if (path === '/app/inspector') return { name: 'inspector' };
  if (path === '/app/connect') return { name: 'connect' };

  // `/incidents/<id>` is the address the workbench used before it moved
  // under `/app`; keep old links and bookmarks working.
  const incident = /^(?:\/app)?\/incidents\/([\w-]+)$/.exec(path);
  if (incident) return { name: 'incidents', incidentId: incident[1] };

  const receipt = /^\/app\/incidents\/([\w-]+)\/receipt$/.exec(path);
  if (receipt) return { name: 'receipt', incidentId: receipt[1] };

  const pipeline = /^\/app\/pipelines\/([\w-]+)$/.exec(path);
  if (pipeline) return { name: 'pipelines', incidentId: pipeline[1] };

  const note = /^\/notes\/([\w-]+)$/.exec(path);
  if (note) return { name: 'note', slug: note[1] };

  return { name: 'notfound' };
}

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

export function isAppRoute(route: Route): boolean {
  return (
    route.name === 'overview' ||
    route.name === 'incidents' ||
    route.name === 'pipelines' ||
    route.name === 'receipt' ||
    route.name === 'agents' ||
    route.name === 'performance' ||
    route.name === 'history' ||
    route.name === 'playbooks' ||
    route.name === 'integrations' ||
    route.name === 'settings' ||
    route.name === 'inspector' ||
    route.name === 'connect'
  );
}

/**
 * Where to go after signing in, from a `?next=` value. Only an in-app path is
 * accepted: it starts with `/app/`, has no `//` and no backslash (either can
 * point a browser at another site), and names a real app screen. Anything
 * else is null, and the caller falls back to Overview.
 */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/app/') || next.includes('//') || next.includes('\\')) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(next)) return null;
  return isAppRoute(parseRoute(next)) ? next : null;
}

export function useRoute(): Route {
  const pathname = usePathname() ?? '/';
  return useMemo(() => parseRoute(pathname), [pathname]);
}
