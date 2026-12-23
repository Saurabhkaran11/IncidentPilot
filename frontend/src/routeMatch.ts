/**
 * Matching an address to a screen, with no Next.js or React imports, so the
 * browser tests can load it directly. router.ts re-exports all of it; import
 * from there in app code.
 */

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
