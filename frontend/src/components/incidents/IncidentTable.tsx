import { ArrowDown, ArrowUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { formatDateTime, formatShortDateTime } from '../../format';
import { paths } from '../../router';
import type { IncidentListItem } from '../../types';
import { StateBadge } from '../Badge';
import { CopyId } from '../ui/CopyId';

type SortKey = 'incident' | 'app' | 'failed' | 'updated';
type SortDir = 'ascending' | 'descending';

const COMPARE: Record<SortKey, (a: IncidentListItem, b: IncidentListItem) => number> = {
  incident: (a, b) => a.incident_id.localeCompare(b.incident_id),
  app: (a, b) => a.app_id.localeCompare(b.app_id),
  failed: (a, b) => a.failed_requests - b.failed_requests,
  updated: (a, b) => new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime(),
};

function SortHeader({
  label,
  column,
  sort,
  onSort,
  numeric,
}: {
  label: ReactNode;
  column: SortKey;
  sort: { key: SortKey; dir: SortDir };
  onSort: (key: SortKey) => void;
  numeric?: boolean;
}) {
  const active = sort.key === column;
  const Arrow = active && sort.dir === 'ascending' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" className={numeric ? 'num' : undefined} aria-sort={active ? sort.dir : 'none'}>
      <button type="button" className={`sort-button${active ? ' active' : ''}`} onClick={() => onSort(column)}>
        {label}
        <Arrow size={12} aria-hidden="true" className={active ? undefined : 'sort-idle'} />
      </button>
    </th>
  );
}

/**
 * Every incident the API returned, as one sortable table. Shown in the centre
 * while no incident is open, so the page is never an empty prompt.
 */
export function IncidentTable({
  items,
  total,
  filterLabel,
  onClearFilter,
}: {
  items: IncidentListItem[];
  /** Incidents before the filter, so the caption can say how many are hidden. */
  total: number;
  /** The active filter, or null when everything is shown. */
  filterLabel: string | null;
  onClearFilter: () => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'updated', dir: 'descending' });

  const onSort = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === 'ascending' ? 'descending' : 'ascending' }
        : { key, dir: key === 'incident' || key === 'app' ? 'ascending' : 'descending' },
    );

  const rows = useMemo(() => {
    const compare = COMPARE[sort.key];
    const sign = sort.dir === 'ascending' ? 1 : -1;
    return [...items].sort((a, b) => sign * compare(a, b));
  }, [items, sort]);

  return (
    <section className="incident-table" aria-labelledby="incident-table-heading">
      <header className="incident-table-head">
        <div>
          <h2 id="incident-table-heading">Incident table</h2>
          <p className="incident-table-caption" aria-live="polite">
            {filterLabel
              ? `${items.length} of ${total} incidents: ${filterLabel.toLowerCase()}`
              : `${total} incident${total === 1 ? '' : 's'}`}
            . Open one to see its impact, evidence, plan and receipt.
          </p>
        </div>
        {filterLabel && (
          <button type="button" className="button small" onClick={onClearFilter}>
            Show all
          </button>
        )}
      </header>
      {rows.length === 0 ? (
        <p className="incident-table-empty">No {filterLabel?.toLowerCase() ?? ''} incidents right now.</p>
      ) : (
        <div className="incident-table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">State</th>
                <SortHeader label="Incident" column="incident" sort={sort} onSort={onSort} />
                <SortHeader label="Application" column="app" sort={sort} onSort={onSort} />
                <SortHeader label="Failed requests" column="failed" sort={sort} onSort={onSort} numeric />
                <SortHeader label="Last updated" column="updated" sort={sort} onSort={onSort} numeric />
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.incident_id} data-state={item.state}>
                  <td>
                    <StateBadge state={item.state} />
                  </td>
                  <td>
                    <span className="id-cell">
                      <a href={paths.incident(item.incident_id)} aria-label={`Open incident ${item.incident_id}`}>
                        Open
                      </a>
                      <CopyId value={item.incident_id} />
                    </span>
                  </td>
                  <td>{item.app_id}</td>
                  <td className="num">{item.failed_requests}</td>
                  <td className="num" title={formatDateTime(item.updated_at)}>
                    {formatShortDateTime(item.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
