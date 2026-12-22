import { motion } from 'motion/react';
import { FlaskConical, RefreshCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';

import { GROUPS, groupOf } from '../components/dashboard/metrics';
import type { GroupKey } from '../components/dashboard/metrics';
import { DemoPanel } from '../components/DemoPanel';
import type { DemoRunState } from '../components/DemoPanel';
import { IncidentDetail } from '../components/IncidentDetail';
import { IncidentList } from '../components/IncidentList';
import { DecisionQueue } from '../components/incidents/DecisionQueue';
import { IncidentTable } from '../components/incidents/IncidentTable';
import { FilterPills } from '../components/ui/FilterPills';
import { Timeline } from '../components/Timeline';
import { useIncidentStream, useNow } from '../hooks';
import type { IncidentListState } from '../hooks';
import { navigate, paths } from '../router';
import type { Capabilities } from '../types';
import '../styles/incidents.css';

interface Props {
  capabilities: Capabilities | null;
  list: IncidentListState;
  demo: DemoRunState;
  selectedId: string | null;
}

/** The three-pane incident view: list, selected incident, activity. */
export function Workbench({ capabilities, list, demo, selectedId }: Props) {
  const stream = useIncidentStream(selectedId);

  const onChanged = useCallback(() => {
    stream.reload();
    list.reload();
  }, [stream, list]);

  const select = useCallback((id: string) => navigate(paths.incident(id)), []);
  const now = useNow(1000);

  // One status filter for the whole page: the queue, the list and the table.
  const [filterChoice, setFilterChoice] = useState<GroupKey | 'all'>('all');
  const filterOptions = useMemo(() => {
    const groups = GROUPS.map((group) => ({
      key: group.key as GroupKey | 'all',
      label: group.label,
      count: list.items.filter((item) => groupOf(item.state) === group.key).length,
    })).filter((option) => option.count > 0);
    return [{ key: 'all' as const, label: 'All', count: list.items.length }, ...groups];
  }, [list.items]);
  // A filter whose last incident just moved on falls back to everything.
  const filter = filterOptions.some((option) => option.key === filterChoice) ? filterChoice : 'all';
  const filterLabel = filter === 'all' ? null : (filterOptions.find((option) => option.key === filter)?.label ?? null);
  const shown = useMemo(
    () => (filter === 'all' ? list.items : list.items.filter((item) => groupOf(item.state) === filter)),
    [list.items, filter],
  );

  const waiting = useMemo(() => list.items.filter((item) => item.state === 'awaiting_approval'), [list.items]);
  const others = useMemo(() => shown.filter((item) => item.state !== 'awaiting_approval'), [shown]);
  const showQueue = filter === 'all' || filter === 'decision';
  // The practice run opens on its own while one is under way, and stays out of the way otherwise.
  const practising = Boolean(demo.runId) && demo.submitted < 3;

  return (
    <div className={selectedId ? 'workbench' : 'workbench no-selection'}>
      {/* layoutScroll: rows animate inside this scrolling pane, so Motion must account for its scroll offset. */}
      <motion.nav className="pane pane-left" aria-label="Incidents" layoutScroll>
        <div className="pane-header pane-title">
          {selectedId ? <h2>Incidents</h2> : <h1>Incidents</h1>}
          <button type="button" className="icon-button" onClick={list.reload} aria-label="Refresh incidents" title="Refresh">
            <RefreshCw size={15} aria-hidden="true" />
          </button>
        </div>
        {list.error && (
          <div className="alert error" role="alert">
            <span aria-hidden="true">!</span>
            <div className="body">
              <p>{list.error.message}</p>
            </div>
          </div>
        )}
        {/* Pills only help once there is more than one kind of incident to tell apart. */}
        {filterOptions.length > 2 && (
          <FilterPills label="Filter incidents by status" options={filterOptions} value={filter} onChange={setFilterChoice} />
        )}
        {showQueue && !(list.loading && list.items.length === 0) && (
          <DecisionQueue items={waiting} selectedId={selectedId} now={now} onSelect={select} />
        )}
        {filter !== 'decision' && (
          <section className="all-incidents" aria-labelledby="all-incidents-heading">
            <div className="pane-header">
              <h2 id="all-incidents-heading">
                {filterLabel ?? (waiting.length ? 'Other incidents' : 'All incidents')}
              </h2>
              {others.length > 0 && <span className="queue-count muted">{others.length}</span>}
            </div>
            <IncidentList
              items={others}
              loading={list.loading}
              selectedId={selectedId}
              onSelect={select}
              emptyText={list.items.length ? 'No other incidents.' : undefined}
            />
          </section>
        )}
        {capabilities && (
          <details className="practice" open={practising || undefined}>
            <summary>
              <FlaskConical size={14} aria-hidden="true" /> Practice run
              <span className="practice-state">{demo.runId ? `${Math.min(demo.submitted, 3)}/3 requests sent` : 'Not started'}</span>
            </summary>
            <DemoPanel capabilities={capabilities} demo={demo} onSubmitted={list.reload} />
          </details>
        )}
      </motion.nav>

      <main className="pane pane-center" id="content" tabIndex={-1}>
        {selectedId ? (
          <IncidentDetail key={selectedId} stream={stream} onChanged={onChanged} />
        ) : list.items.length > 0 ? (
          <IncidentTable
            items={shown}
            total={list.items.length}
            filterLabel={filterLabel}
            onClearFilter={() => setFilterChoice('all')}
          />
        ) : list.loading ? (
          <div className="skeleton" style={{ height: 240 }} aria-busy="true" aria-label="Loading incidents" />
        ) : (
          <div className="empty">
            <h3>No incidents yet</h3>
            <p>
              Create a demo run, inject the fault from your terminal, then submit three requests. An incident opens as
              soon as the first request fails.
            </p>
          </div>
        )}
      </main>

      {/* Activity belongs to one incident; with none open, the table takes its room. */}
      {selectedId && (
        <aside className="pane pane-right" aria-label="Activity timeline">
          <div className="pane-header">
            <h2>Activity</h2>
          </div>
          <Timeline events={stream.events} live={stream.live} />
        </aside>
      )}
    </div>
  );
}
