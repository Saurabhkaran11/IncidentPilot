import { AnimatePresence, motion } from 'motion/react';

import { formatTime } from '../format';
import { itemVariants } from '../motion';
import type { IncidentListItem } from '../types';
import { StateBadge } from './Badge';

interface Props {
  items: IncidentListItem[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (incidentId: string) => void;
  /** Said instead of the first-run hint when the list is empty for another reason. */
  emptyText?: string;
}

export function IncidentList({ items, loading, selectedId, onSelect, emptyText }: Props) {
  if (loading && items.length === 0) {
    return (
      <div aria-busy="true" aria-label="Loading incidents">
        <div className="skeleton" style={{ height: 62 }} />
        <div className="skeleton" style={{ height: 62 }} />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="state-blurb">
        {emptyText ?? 'No incidents yet. Open the practice run below: create a run, inject the fault, then send the requests.'}
      </p>
    );
  }

  return (
    <ul className="incident-list">
      {/* `layout` slides rows to their new place when an update reorders the
          list, so the selected incident never appears to jump. */}
      <AnimatePresence initial={false}>
        {items.map((item) => (
        <motion.li
          className="incident-item"
          key={item.incident_id}
          layout
          variants={itemVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <button
            type="button"
            aria-current={item.incident_id === selectedId}
            onClick={() => onSelect(item.incident_id)}
          >
            <div className="row">
              <StateBadge state={item.state} />
              <span className="meta">{formatTime(item.updated_at)}</span>
            </div>
            <div className="headline">
              {item.failed_requests} request{item.failed_requests === 1 ? '' : 's'} failed
            </div>
            <div className="meta">
              <span>{item.app_id}</span>
              <code className="incident-id" title={item.incident_id}>
                {item.incident_id}
              </code>
            </div>
          </button>
        </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
