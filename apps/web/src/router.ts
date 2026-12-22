/**
 * Hash routing for the whole app.
 *
 * The workbench already kept the selected incident in the URL hash so that a
 * refresh restores the same work item. This extends that to every screen
 * instead of adding a router dependency. Hash routes also mean the static
 * build works from any path with no server rewrite rules.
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

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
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

  // `#/incidents/<id>` is the address the workbench used before it moved
  // under `#/app`; keep old links and bookmarks working.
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
  landing: '#/',
  signin: '#/signin',
  signup: '#/signup',
  overview: '#/app',
  incidents: '#/app/incidents',
  incident: (id: string) => `#/app/incidents/${id}`,
  pipelines: '#/app/pipelines',
  pipeline: (id: string) => `#/app/pipelines/${id}`,
  agents: '#/app/agents',
  performance: '#/app/performance',
  history: '#/app/history',
  playbooks: '#/app/playbooks',
  integrations: '#/app/integrations',
  settings: '#/app/settings',
  inspector: '#/app/inspector',
  notes: '#/notes',
  note: (slug: string) => `#/notes/${slug}`,
} as const;

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  if (to === window.location.hash) {
    // The browser fires no `hashchange` for the address it is already on, so
    // anything waiting on the route would wait forever. Tell it ourselves.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else if (options.replace) {
    window.location.replace(to);
  } else {
    window.location.hash = to;
  }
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
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
