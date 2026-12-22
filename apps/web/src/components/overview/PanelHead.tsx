import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * The header every Overview panel shares: an icon tile, the panel's heading
 * (which names its region, so keep the text stable), an optional count and
 * optional tools on the right.
 */
export function PanelHead({
  id,
  title,
  icon: Icon,
  tone = 'neutral',
  count,
  children,
}: {
  /** Id of the heading; the panel's `aria-labelledby` points here. */
  id: string;
  title: string;
  icon: LucideIcon;
  tone?: 'neutral' | 'blue' | 'amber' | 'green';
  /** Shown beside the title when greater than zero. */
  count?: number;
  children?: ReactNode;
}) {
  return (
    <header className="card-head panel-head">
      <div className="panel-title">
        <span className={`panel-icon tone-${tone}`} aria-hidden="true">
          <Icon size={16} strokeWidth={2} />
        </span>
        <h2 id={id}>{title}</h2>
        {count !== undefined && count > 0 && <span className={`count-pill ${tone === 'amber' ? 'amber' : ''}`}>{count}</span>}
      </div>
      {children && <div className="card-head-tools">{children}</div>}
    </header>
  );
}

/** A small labelled fact for the page header: an icon, a label for screen readers, a value. */
export function ContextChip({ icon: Icon, label, children, tone }: { icon: LucideIcon; label: string; children: ReactNode; tone?: 'live' | 'sim' | 'offline' }) {
  return (
    <li className={`context-chip${tone ? ` ${tone}` : ''}`}>
      <Icon size={14} aria-hidden="true" />
      <span className="visually-hidden">{label}: </span>
      {children}
    </li>
  );
}
