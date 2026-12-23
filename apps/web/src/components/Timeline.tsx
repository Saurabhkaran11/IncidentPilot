import { motion } from 'motion/react';

import { eventLabel, formatTime } from '../format';
import { enter } from '../motion';
import type { IncidentEvent } from '../types';

/** Event types whose node gets a colour, so the eye finds the turning points. */
function toneFor(type: string): string {
  if (type === 'receipt.created' || type === 'verification.completed') return 'good';
  if (type === 'incident.needs_attention' || type === 'plan.invalidated') return 'bad';
  if (type === 'decision.recorded') return 'decision';
  return '';
}

/**
 * Sanitized event payloads only -- these are the server's own event records,
 * never model reasoning. Values are rendered as escaped text.
 */
function summarize(data: Record<string, unknown>): [string, string][] {
  const parts: [string, string][] = [];
  for (const [key, value] of Object.entries(data)) {
    if (value === null || value === undefined) continue;
    if (key === 'operation_id') continue;
    const rendered = Array.isArray(value) ? `${value.length}` : String(value);
    if (rendered.length > 90) continue;
    parts.push([key.replace(/_/g, ' '), rendered]);
  }
  return parts;
}

export function Timeline({ events, live }: { events: IncidentEvent[]; live: boolean }) {
  if (events.length === 0) {
    return <p className="state-blurb">No activity recorded yet.</p>;
  }

  return (
    <>
      <ol className="timeline">
        {events.map((event) => (
          <motion.li
            key={event.event_id}
            className={toneFor(event.type)}
            // Each event slides in from the side it was appended on.
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={enter}
          >
            <span className="node" aria-hidden="true" />
            <div className="when">
              <time dateTime={event.occurred_at}>{formatTime(event.occurred_at)}</time>
              <span>#{event.sequence}</span>
            </div>
            <div className="what">{eventLabel(event.type)}</div>
            {summarize(event.data).length > 0 && (
              <dl className="payload">
                {summarize(event.data).map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd title={value}>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </motion.li>
        ))}
      </ol>
      {live && (
        <p className="state-blurb" role="status">
          Polling for new activity every 2 seconds…
        </p>
      )}
    </>
  );
}
