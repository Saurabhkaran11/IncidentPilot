/**
 * Polling primitives.
 *
 * The API contract asks for: poll every two seconds while the incident is
 * active, back off on failure, and stop on a terminal state or a hidden tab.
 * `usePoll` is the one place all three rules live.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError, api } from './api';
import type { Incident, IncidentEvent, IncidentListItem } from './types';
import { ACTIVE_STATES } from './types';

const BASE_INTERVAL_MS = 2000;
const MAX_INTERVAL_MS = 30_000;

function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/**
 * Runs `task` immediately, then on an interval while `enabled` and the tab is
 * visible. A rejected task doubles the delay until it succeeds again.
 */
function usePoll(task: () => Promise<void>, enabled: boolean, intervalMs = BASE_INTERVAL_MS): void {
  const taskRef = useLatest(task);
  const enabledRef = useLatest(enabled);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let delay = intervalMs;

    const schedule = () => {
      if (cancelled || !enabledRef.current || document.visibilityState !== 'visible') return;
      timer = window.setTimeout(run, delay);
    };

    // The initial fetch always runs, even in a background tab -- a hidden tab
    // must stop the *repeat*, not leave the page permanently blank. Only
    // `schedule` consults visibility.
    const run = async () => {
      if (cancelled) return;
      try {
        await taskRef.current();
        delay = intervalMs;
      } catch {
        delay = Math.min(delay * 2, MAX_INTERVAL_MS);
      }
      schedule();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        window.clearTimeout(timer);
        void run();
      } else {
        window.clearTimeout(timer);
      }
    };

    void run();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // `enabled` is read through a ref inside the loop, but a change to it must
    // restart (or stop) the loop, so it stays in the dependency list.
  }, [enabled, intervalMs, enabledRef, taskRef]);
}

export interface IncidentListState {
  items: IncidentListItem[];
  loading: boolean;
  error: ApiError | null;
  /** When the list last came back from the API (epoch ms), for "synced" labels. */
  syncedAt: number | null;
  reload: () => void;
}

export function useIncidentList(): IncidentListState {
  const [items, setItems] = useState<IncidentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await api.listIncidents();
      setItems(response.items);
      setSyncedAt(Date.now());
      setError(null);
    } catch (caught) {
      setError(caught as ApiError);
      throw caught;
    } finally {
      setLoading(false);
    }
  }, []);

  usePoll(load, true, 5000);
  const reload = useCallback(() => void load().catch(() => undefined), [load]);
  return { items, loading, error, syncedAt, reload };
}

export interface IncidentStreamState {
  incident: Incident | null;
  events: IncidentEvent[];
  loading: boolean;
  error: ApiError | null;
  /** True while the server still has work in flight for this incident. */
  live: boolean;
  reload: () => void;
}

export function useIncidentStream(incidentId: string | null): IncidentStreamState {
  const [incident, setIncident] = useState<Incident | null>(null);
  const [events, setEvents] = useState<IncidentEvent[]>([]);
  const [loading, setLoading] = useState(Boolean(incidentId));
  const [error, setError] = useState<ApiError | null>(null);
  const lastSequence = useRef(0);

  useEffect(() => {
    setIncident(null);
    setEvents([]);
    setError(null);
    setLoading(Boolean(incidentId));
    lastSequence.current = 0;
  }, [incidentId]);

  const load = useCallback(async () => {
    if (!incidentId) return;
    try {
      const next = await api.getIncident(incidentId);
      setIncident(next);
      const page = await api.listEvents(incidentId, lastSequence.current);
      if (page.items.length) {
        lastSequence.current = Math.max(lastSequence.current, page.last_sequence);
        // Two overlapping fetches (a manual reload racing the poll, or React's
        // double-invoked effects in development) can both start from the same
        // cursor, so the merge dedupes rather than trusting the cursor alone.
        setEvents((previous) => {
          const seen = new Set(previous.map((event) => event.event_id));
          const additions = page.items.filter((event) => !seen.has(event.event_id));
          return additions.length ? [...previous, ...additions] : previous;
        });
      }
      setError(null);
    } catch (caught) {
      setError(caught as ApiError);
      throw caught;
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  const live = incident !== null && ACTIVE_STATES.has(incident.state);
  // Keep polling until we have loaded the incident at least once, then only
  // while it is doing something. A terminal incident stops the timer entirely.
  usePoll(load, Boolean(incidentId) && (incident === null || live));

  const reload = useCallback(() => void load().catch(() => undefined), [load]);
  // For one render after the selection changes, state still holds the
  // previous incident (the reset above runs in an effect). Never hand that out.
  const stale = incident !== null && incident.incident_id !== incidentId;
  return {
    incident: stale ? null : incident,
    events: stale ? [] : events,
    loading: stale ? true : loading,
    error,
    live: stale ? false : live,
    reload,
  };
}

/** Ticking clock for the plan-expiry countdown. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/* ------------------------------------------------------------- event log */

// Kept across screens, so moving between Overview, Pipelines and History
// does not refetch an incident whose `updated_at` has not moved.
const eventCache = new Map<string, { updatedAt: string; events: IncidentEvent[] }>();

async function fetchAllEvents(incidentId: string): Promise<IncidentEvent[]> {
  const all: IncidentEvent[] = [];
  let after = 0;
  // The API pages by sequence; follow it to the end, with a hard stop so a
  // misbehaving server cannot loop forever.
  for (let page = 0; page < 20; page += 1) {
    const response = await api.listEvents(incidentId, after);
    all.push(...response.items);
    if (!response.has_more || response.items.length === 0) break;
    after = response.last_sequence;
  }
  return all;
}

export interface EventLogState {
  /** Events per incident id, oldest first. */
  byIncident: Record<string, IncidentEvent[]>;
  /** True until every listed incident has been loaded once. */
  loading: boolean;
  /** The last failure, if any incident's log could not be loaded. */
  error: ApiError | null;
  /** Incidents whose latest log could not be loaded. Others are unaffected. */
  failed: ReadonlySet<string>;
}

/**
 * The event log of every incident in `items`. Refetches an incident only
 * when its `updated_at` changes, which the list poll already tracks. Each
 * incident loads on its own: one failing log does not hold back the rest.
 */
export function useEventLog(items: IncidentListItem[]): EventLogState {
  const signature = items.map((item) => `${item.incident_id}@${item.updated_at}`).join('|');
  const read = useCallback(() => {
    const next: Record<string, IncidentEvent[]> = {};
    for (const item of items) {
      const cached = eventCache.get(item.incident_id);
      if (cached) next[item.incident_id] = cached.events;
    }
    return next;
    // `signature` captures everything about `items` that matters here.
  }, [signature]);

  const [byIncident, setByIncident] = useState<Record<string, IncidentEvent[]>>(read);
  const [error, setError] = useState<ApiError | null>(null);
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const [pending, setPending] = useState(() => items.some((item) => eventCache.get(item.incident_id)?.updatedAt !== item.updated_at));

  useEffect(() => {
    let cancelled = false;
    const stale = items.filter((item) => eventCache.get(item.incident_id)?.updatedAt !== item.updated_at);
    setByIncident(read());
    if (stale.length === 0) {
      setPending(false);
      setFailed((current) => (current.size ? new Set() : current));
      setError(null);
      return undefined;
    }
    setPending(true);
    const failures = new Set<string>();
    let lastError: ApiError | null = null;
    void Promise.allSettled(
      stale.map(async (item) => {
        try {
          const events = await fetchAllEvents(item.incident_id);
          eventCache.set(item.incident_id, { updatedAt: item.updated_at, events });
          // Show each log as soon as it arrives.
          if (!cancelled) setByIncident(read());
        } catch (caught) {
          failures.add(item.incident_id);
          lastError = caught as ApiError;
        }
      }),
    ).then(() => {
      if (cancelled) return;
      setFailed(failures);
      setError(lastError);
      setByIncident(read());
      setPending(false);
    });
    return () => {
      cancelled = true;
    };
  }, [signature]);

  return { byIncident, loading: pending && Object.keys(byIncident).length === 0, error, failed };
}

/** Every event of one incident, from the shared cache when it is current. */
export async function eventsFor(incidentId: string): Promise<IncidentEvent[]> {
  const cached = eventCache.get(incidentId);
  if (cached) return cached.events;
  return fetchAllEvents(incidentId);
}
