import { AnimatePresence, motion } from 'motion/react';
import { Activity } from 'lucide-react';

import { PanelHead } from '../overview/PanelHead';
import { useEffect, useRef, useState } from 'react';

import { eventLabel, formatDateTime, formatTime } from '../../format';
import { paths } from '../../router';
import type { FeedEntry } from './derive';
import type { Stage } from './stages';
import { stageOfEvent } from './stages';

function tone(entry: FeedEntry): string {
  const { type, data } = entry.event;
  if (type === 'receipt.created' || type === 'execution.reconciled') return 'green';
  if (type === 'plan.created') return 'amber';
  // An approval sets the change in motion; a rejection ends the run with nothing changed.
  if (type === 'decision.recorded') return data.decision === 'reject' ? 'neutral' : 'blue';
  if (type.startsWith('investigation') || type.startsWith('execution') || type.startsWith('replay')) return 'blue';
  if (type === 'incident.detected') return 'red';
  return 'neutral';
}

/** The newest events across every incident, as they arrive from the poll. */
function keyOf(entry: FeedEntry): string {
  return `${entry.incidentId}:${entry.event.event_id}`;
}

/**
 * What a screen reader hears when the poll brings new events: a count and the
 * newest one. The first load is not announced; it is just the page arriving.
 */
function useArrivals(entries: FeedEntry[], loading: boolean): string {
  const seen = useRef<Set<string> | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (loading) return;
    if (seen.current === null) {
      seen.current = new Set(entries.map(keyOf));
      return;
    }
    const fresh = entries.filter((entry) => !seen.current!.has(keyOf(entry)));
    for (const entry of entries) seen.current.add(keyOf(entry));
    if (fresh.length === 0) return;
    const newest = fresh[0];
    setMessage(
      `${fresh.length} new ${fresh.length === 1 ? 'event' : 'events'}. Latest: ${eventLabel(newest.event.type)} on ${newest.incidentId}.`,
    );
  }, [entries, loading]);
  return message;
}

export function ActivityFeed({
  entries,
  stages,
  loading,
  limit,
}: {
  entries: FeedEntry[];
  stages: Stage[];
  loading: boolean;
  /** Show only the newest few; the rest are one click away in Execution history. */
  limit?: number;
}) {
  const announcement = useArrivals(entries, loading);
  const shown = limit ? entries.slice(0, limit) : entries;
  return (
    <section className="card feed" aria-labelledby="feed-heading">
      <PanelHead id="feed-heading" title="Live activity" icon={Activity} tone="green">
        <a href={paths.history}>{entries.length > shown.length ? `All ${entries.length} events` : 'All events'}</a>
      </PanelHead>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {loading ? (
        <div aria-busy="true" aria-label="Loading activity">
          <div className="skeleton" style={{ height: 180 }} />
        </div>
      ) : entries.length === 0 ? (
        <p className="card-empty">No events yet. They appear here as soon as a run starts.</p>
      ) : (
        <ol className="feed-list">
          <AnimatePresence initial={false}>
            {shown.map((entry) => (
              <motion.li
                key={keyOf(entry)}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
              >
                <span className={`feed-dot tone-${tone(entry)}`} aria-hidden="true" />
                <div className="feed-body">
                  <p className="feed-title">
                    {eventLabel(entry.event.type)}
                    <span className="feed-stage">{stages[stageOfEvent(entry.event.type) - 1]?.short}</span>
                  </p>
                  <p className="feed-meta">
                    <a href={paths.pipeline(entry.incidentId)}>
                      <code>{entry.incidentId}</code>
                    </a>
                    <span className="feed-app">{entry.appId}</span>
                  </p>
                </div>
                <time dateTime={entry.event.occurred_at} title={formatDateTime(entry.event.occurred_at)}>
                  {formatTime(entry.event.occurred_at)}
                </time>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
    </section>
  );
}
