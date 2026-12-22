import type { Route } from './router';

/*
 * Each screen is its own file, downloaded the first time it is shown, so
 * opening one page doesn't download every other page as well. After sign-in
 * the remaining app screens are fetched in the background (see
 * SignedInApp), so moving between them stays instant.
 */
export const load = {
  landing: () => import('./views/Landing'),
  auth: () => import('./views/AuthPage'),
  notes: () => import('./views/Notes'),
  overview: () => import('./views/Overview'),
  workbench: () => import('./views/Workbench'),
  pipelines: () => import('./views/Pipelines'),
  agents: () => import('./views/Agents'),
  analytics: () => import('./views/Analytics'),
  console: () => import('./views/Console'),
  inspector: () => import('./views/Inspector'),
};
export const APP_SCREENS = [load.overview, load.workbench, load.pipelines, load.agents, load.analytics, load.console];

/** The loader for the screen at this route, or null for screens bundled with the app. */
export function loaderFor(route: Route): (() => Promise<unknown>) | null {
  switch (route.name) {
    case 'landing':
      return load.landing;
    case 'signin':
    case 'signup':
      return load.auth;
    case 'notes':
    case 'note':
      return load.notes;
    case 'overview':
      return load.overview;
    case 'incidents':
      return load.workbench;
    case 'pipelines':
      return load.pipelines;
    case 'agents':
      return load.agents;
    case 'performance':
    case 'history':
      return load.analytics;
    case 'playbooks':
    case 'integrations':
    case 'settings':
      return load.console;
    case 'inspector':
      return load.inspector;
    default:
      return null;
  }
}
