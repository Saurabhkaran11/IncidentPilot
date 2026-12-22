import { ArrowRight, LayoutDashboard, ListTree, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { STATE_META } from '../format';
import { paths } from '../router';
import type { IncidentListItem } from '../types';

interface Entry {
  id: string;
  label: string;
  detail: string;
  href: string;
  kind: 'page' | 'incident';
}

const PAGES: Entry[] = [
  { id: 'page-overview', label: 'Overview', detail: 'Command centre: metrics, pipeline, approvals and activity', href: paths.overview, kind: 'page' },
  { id: 'page-incidents', label: 'Incidents', detail: 'The workbench: evidence, plans and receipts', href: paths.incidents, kind: 'page' },
  { id: 'page-pipelines', label: 'Pipelines', detail: 'Each incident stage by stage, with its events and timings', href: paths.pipelines, kind: 'page' },
  { id: 'page-agents', label: 'AI agents', detail: 'The components that detect, investigate, plan, execute and verify', href: paths.agents, kind: 'page' },
  { id: 'page-performance', label: 'Performance', detail: 'Time to recovery, approval wait and incident trends', href: paths.performance, kind: 'page' },
  { id: 'page-history', label: 'Execution history', detail: 'Every recorded event, searchable', href: paths.history, kind: 'page' },
  { id: 'page-playbooks', label: 'Playbooks', detail: 'What the recovery does, step by step', href: paths.playbooks, kind: 'page' },
  { id: 'page-integrations', label: 'Integrations', detail: 'Where evidence comes from and what it can change', href: paths.integrations, kind: 'page' },
  { id: 'page-settings', label: 'Settings', detail: 'Profile, workspace, role and session', href: paths.settings, kind: 'page' },
];

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Search for a page or an incident. A native <dialog>, so focus is trapped and
 * Escape closes it without extra code; the list follows the combobox pattern.
 */
export function CommandPalette({ incidents }: { incidents: IncidentListItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  const entries = useMemo(() => {
    const all: Entry[] = [
      ...PAGES,
      ...incidents.map((item) => ({
        id: `incident-${item.incident_id}`,
        label: item.incident_id,
        detail: `${STATE_META[item.state].label} · ${item.app_id} · ${item.failed_requests} failed requests`,
        href: paths.incident(item.incident_id),
        kind: 'incident' as const,
      })),
    ];
    const needle = query.trim().toLowerCase();
    return (needle ? all.filter((entry) => `${entry.label} ${entry.detail}`.toLowerCase().includes(needle)) : all).slice(0, 8);
  }, [incidents, query]);

  const open = () => {
    setQuery('');
    setActive(0);
    dialog.current?.showModal();
    input.current?.focus();
  };

  const close = () => dialog.current?.close();

  const go = (entry: Entry | undefined) => {
    if (!entry) return;
    close();
    window.location.hash = entry.href.replace(/^#/, '');
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (dialog.current?.open) close();
        else open();
      }
    };
    // Back, forward or a link elsewhere moves the page under it: close too.
    const onRoute = () => dialog.current?.close();
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onRoute);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onRoute);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        className="search-trigger"
        onClick={open}
        aria-haspopup="dialog"
        // The visible text is hidden on narrow screens, so the button carries its own name.
        aria-label="Search incidents"
        aria-keyshortcuts="Meta+K Control+K"
      >
        <Search size={15} aria-hidden="true" />
        <span className="search-trigger-label">Search incidents</span>
        <kbd aria-hidden="true">{IS_MAC ? '⌘' : 'Ctrl'} K</kbd>
      </button>

      <dialog
        ref={dialog}
        className="cmdk"
        aria-label="Search"
        onClick={(event) => {
          // A click on the backdrop lands on the dialog element itself.
          if (event.target === dialog.current) close();
        }}
      >
        <div className="cmdk-field">
          <Search size={16} aria-hidden="true" />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={entries[active]?.id}
            aria-label="Search pages and incidents"
            placeholder="Search pages and incidents"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActive((index) => Math.min(index + 1, entries.length - 1));
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive((index) => Math.max(index - 1, 0));
              } else if (event.key === 'Enter') {
                event.preventDefault();
                go(entries[active]);
              }
            }}
          />
          <kbd aria-hidden="true">Esc</kbd>
        </div>
        <ul id={listId} role="listbox" aria-label="Results" className="cmdk-list">
          {entries.length === 0 && <li className="cmdk-empty">Nothing matches “{query}”.</li>}
          {entries.map((entry, index) => (
            <li
              key={entry.id}
              id={entry.id}
              role="option"
              aria-selected={index === active}
              className="cmdk-option"
              onPointerMove={() => setActive(index)}
              onClick={() => go(entry)}
            >
              <span className="cmdk-icon" aria-hidden="true">
                {entry.kind === 'page' ? (
                  entry.href === paths.overview ? <LayoutDashboard size={16} /> : <ListTree size={16} />
                ) : (
                  <ArrowRight size={16} />
                )}
              </span>
              <span className="cmdk-text">
                <span className={entry.kind === 'incident' ? 'cmdk-label mono' : 'cmdk-label'}>{entry.label}</span>
                <span className="cmdk-detail">{entry.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
