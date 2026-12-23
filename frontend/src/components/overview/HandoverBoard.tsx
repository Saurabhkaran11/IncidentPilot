import type { ReactNode } from 'react';
import { useId, useMemo, useState } from 'react';

import { STATE_META, formatShortDateTime } from '../../format';
import { paths } from '../../router';
import type { IncidentListItem } from '../../types';
import { PendingApprovals } from '../pipeline/Approvals';
import type { Stage } from '../pipeline/stages';
import type { ColumnKey, StageColumn } from './stageColumns';
import { COLUMNS, columnOf } from './stageColumns';

/** How many incidents a column lists before it links to the full list. */
const COLUMN_LIMIT = 5;

type CountState = 'loading' | 'unavailable' | 'ready';

function Count({ state, value }: { state: CountState; value: number }) {
  return (
    <span data-column-count="" data-count-state={state} className="board-count">
      {state === 'loading' ? (
        <>
          <span aria-hidden="true" className="board-count-pending" />
          <span className="sr-only">Loading</span>
        </>
      ) : state === 'unavailable' ? (
        <span title="Not loaded">—</span>
      ) : (
        value
      )}
    </span>
  );
}

function Item({ item }: { item: IncidentListItem }) {
  return (
    <li className="board-item">
      <a className="board-item-id" href={paths.incident(item.incident_id)} translate="no">
        {item.incident_id}
      </a>
      <span className="board-item-line">
        <span>{item.app_id}</span>
        <span>
          {item.failed_requests} failed {item.failed_requests === 1 ? 'request' : 'requests'}
        </span>
      </span>
      <span className="board-item-line text-ink-faint">
        <span>{STATE_META[item.state].label}</span>
        <time className="font-mono tabular-nums" dateTime={item.updated_at}>
          {formatShortDateTime(item.updated_at)}
        </time>
      </span>
    </li>
  );
}

function Column({
  column,
  items,
  countState,
  selected,
  children,
}: {
  column: StageColumn;
  items: IncidentListItem[];
  countState: CountState;
  selected: boolean;
  children?: ReactNode;
}) {
  const headingId = useId();
  const shown = items.slice(0, COLUMN_LIMIT);
  return (
    <section
      className="board-column"
      data-column={column.key}
      data-tone={column.tone}
      data-selected={selected || undefined}
      aria-labelledby={headingId}
    >
      <header className="board-column-head">
        <span aria-hidden="true" className="board-dot" />
        <h2 id={headingId} className="board-column-title">
          {column.title}
        </h2>
        <Count state={countState} value={items.length} />
      </header>
      {countState === 'ready' && items.length === 0 && !children && (
        <p data-column-empty="" className="board-empty">
          {column.empty}
        </p>
      )}
      {countState === 'unavailable' && <p className="board-empty">Not loaded.</p>}
      {children ??
        (countState === 'loading' ? (
          <div aria-hidden="true" className="skeleton" style={{ height: 56 }} />
        ) : (
          shown.length > 0 && (
            <ul className="board-items">
              {shown.map((item) => (
                <Item key={item.incident_id} item={item} />
              ))}
            </ul>
          )
        ))}
      {items.length > shown.length && !children && (
        <a className="board-more" href={paths.incidents}>
          All {items.length} in Incidents
        </a>
      )}
    </section>
  );
}

/**
 * The Overview's handover board: every incident in the list, grouped by stage,
 * each stage with its count. Awaiting approval is the bottleneck, so it is
 * twice as wide and holds the decision cards. On a phone one stage shows at a
 * time, with a switch that carries every stage's count.
 */
export function HandoverBoard({
  items,
  stages,
  loading,
  failed = false,
  stale = false,
  onReview,
  onChanged,
}: {
  /** The whole incident list, never a filtered or period-scoped part of it, so the counts add up to it. */
  items: IncidentListItem[];
  stages: Stage[];
  /** The list has not arrived yet. */
  loading: boolean;
  /** The list could not be loaded and there is nothing to show. */
  failed?: boolean;
  /** The last refresh failed; the counts are from the sync before. */
  stale?: boolean;
  onReview: (id: string) => void;
  onChanged: () => void;
}) {
  const [selected, setSelected] = useState<ColumnKey>('awaiting');
  const grouped = useMemo(() => {
    const result = Object.fromEntries(COLUMNS.map((c) => [c.key, [] as IncidentListItem[]])) as Record<ColumnKey, IncidentListItem[]>;
    for (const item of items) result[columnOf(item.state)].push(item);
    return result;
  }, [items]);
  const countState: CountState = loading ? 'loading' : failed ? 'unavailable' : 'ready';

  return (
    <section aria-label="Incidents by stage" aria-busy={loading || undefined} className="board approvals">
      <div className="board-tools">
        <p className="board-total">
          {countState === 'loading'
            ? 'Loading incidents…'
            : countState === 'unavailable'
              ? 'Incidents could not be loaded.'
              : `${items.length} ${items.length === 1 ? 'incident' : 'incidents'} by stage`}
          {stale && countState === 'ready' && <span className="text-ink-faint"> · from the last sync, refresh failed</span>}
        </p>
        <div role="group" aria-label="Choose a stage" className="board-switch">
          {COLUMNS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={selected === c.key}
              data-tone={c.tone}
              className="board-switch-button"
              onClick={() => setSelected(c.key)}
            >
              {c.title}{' '}
              <span className="board-switch-count">{countState === 'ready' ? grouped[c.key].length : '–'}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="board-work">
        {COLUMNS.map((c) => (
          <Column key={c.key} column={c} items={grouped[c.key]} countState={countState} selected={selected === c.key}>
            {c.key === 'awaiting' && countState !== 'unavailable' ? (
              <PendingApprovals
                items={grouped.awaiting}
                stages={stages}
                loading={countState === 'loading'}
                onReview={onReview}
                onChanged={onChanged}
                embedded
              />
            ) : undefined}
          </Column>
        ))}
      </div>
    </section>
  );
}
