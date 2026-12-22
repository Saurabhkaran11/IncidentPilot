import { CAPABILITIES_PATH, INCIDENTS_PATH, startEarly } from './api';
import { currentPath, isAppRoute, parseRoute } from './router';
import { loaderFor } from './screens';
import { SESSION_KEY } from './storageKeys';

/**
 * Runs as soon as the browser has the page, before the app itself has
 * downloaded. Starts, in parallel, the current screen's file and (for a
 * signed-in person on an app screen) the first API requests, so the app
 * doesn't wait for each of them in turn once it starts.
 */
export function bootEarly(): void {
  // An old `#/...` link is rewritten later, by the router; read it as it is here.
  const hash = window.location.hash;
  const route = parseRoute(hash.startsWith('#/') ? hash : currentPath());
  void loaderFor(route)?.().catch(() => undefined);
  let signedIn = false;
  try {
    signedIn = Boolean(window.localStorage.getItem(SESSION_KEY));
  } catch {
    /* storage blocked: the app shows sign-in as usual */
  }
  if (signedIn && isAppRoute(route)) startEarly([CAPABILITIES_PATH, INCIDENTS_PATH]);
}
