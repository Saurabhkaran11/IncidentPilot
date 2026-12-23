/**
 * The three ways a figure can be missing, each drawn differently so none is
 * mistaken for another or for a real zero (which is just the number 0):
 *   pending      a small spinner and "Loading"
 *   stale        "Updated <time>, refreshing" in the waiting tone
 *   unavailable  faint "Not available" and the reason (left out only when
 *                the reason already sits right beside it)
 * Styles live in styles/app.css (.data-pending, .data-stale, .data-unavailable).
 */

export function Pending() {
  return <span className="data-pending">Loading</span>;
}

export function Stale({ at }: { at: number }) {
  const date = new Date(at);
  return (
    <span className="data-stale">
      Updated{' '}
      <time className="mono" dateTime={date.toISOString()}>
        {date.toLocaleTimeString()}
      </time>
      , refreshing
    </span>
  );
}

export function Unavailable({ reason }: { reason?: string }) {
  return (
    <span className="data-unavailable" title={reason}>
      Not available{reason ? ` (${reason})` : ''}
    </span>
  );
}
