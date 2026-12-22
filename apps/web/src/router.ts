/**
 * Routing for the whole app, on real URLs (`/app/incidents/<id>`).
 *
 * Next.js serves the same page for every path (app/[[...slug]]) and the app
 * picks the screen from the address. Navigation uses the History API, so it
 * never reloads the page: `navigate()` for code, and one document-level click
 * handler for ordinary `<a href="/...">` links. Old `#/...` addresses from the
 * hash-routing days are rewritten to the matching path when the app starts.
 */

import { useEffect, useState } from 'react';

export type Route =
  | { name: 'landing' }
  | { name: 'signin' }
  | { name: 'signup' }
  | { name: 'overview' }
  | { name: 'incidents'; incidentId: string | null }
  | { name: 'pipelines'; incidentId: string | null }
  | { name: 'agents' }
  | { name: 'performance' }
  | { name: 'history' }
  | { name: 'playbooks' }
  | { name: 'integrations' }
  | { name: 'settings' }
  | { name: 'inspector' }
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

  // `/incidents/<id>` is the address the workbench used before it moved
  // under `/app`; keep old links and bookmarks working.
  const incident = /^(?:\/app)?\/incidents\/([\w-]+)$/.exec(path);
  if (incident) return { name: 'incidents', incidentId: incident[1] };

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
  pipelines: '/app/pipelines',
  pipeline: (id: string) => `/app/pipelines/${id}`,
  agents: '/app/agents',
  performance: '/app/performance',
  history: '/app/history',
  playbooks: '/app/playbooks',
  integrations: '/app/integrations',
  settings: '/app/settings',
  inspector: '/app/inspector',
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

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  const target = to.replace(/^#/, '') || '/';
  if (target !== currentPath()) {
    if (options.replace) window.history.replaceState(null, '', target);
    else window.history.pushState(null, '', target);
  }
  // Also announced when the address is unchanged, so anything waiting on the
  // route (focus, closing a drawer) still runs.
  announce();
}

/** Calls `listener` after every route change. Returns the unsubscribe function. */
export function onRouteChange(listener: () => void): () => void {
  window.addEventListener(ROUTE_EVENT, listener);
  return () => window.removeEventListener(ROUTE_EVENT, listener);
}

let started = false;

/**
 * One-time setup, run before the first render: rewrite an old `#/...` address
 * to its path, follow back and forward, and keep same-site link clicks inside
 * the app instead of reloading the page.
 */
export function startRouter(): void {
  if (started) return;
  started = true;

  if (window.location.hash.startsWith('#/')) {
    window.history.replaceState(null, '', window.location.hash.slice(1));
  }

  window.addEventListener('popstate', announce);

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element | null)?.closest?.('a[href]');
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (anchor.target && anchor.target !== '_self') return;
    if (anchor.hasAttribute('download') || anchor.origin !== window.location.origin) return;
    const href = anchor.getAttribute('href') ?? '';
    if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/v1/')) return;
    event.preventDefault();
    navigate(anchor.pathname);
  });
}

export function isAppRoute(route: Route): boolean {
  return (
    route.name === 'overview' ||
    route.name === 'incidents' ||
    route.name === 'pipelines' ||
    route.name === 'agents' ||
    route.name === 'performance' ||
    route.name === 'history' ||
    route.name === 'playbooks' ||
    route.name === 'integrations' ||
    route.name === 'settings' ||
    route.name === 'inspector'
  );
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(currentPath()));

  useEffect(() => onRouteChange(() => setRoute(parseRoute(currentPath()))), []);

  return route;
}

// Runs when the module first loads, before any screen reads the address, so an
// old `#/...` link is already a path by the time the first route is parsed.
if (typeof window !== 'undefined') startRouter();
