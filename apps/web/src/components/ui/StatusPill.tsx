import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import '../../styles/ui.css';

export type PillTone = 'neutral' | 'blue' | 'amber' | 'green' | 'red';

/**
 * A short state label: an optional icon and a word or two. The text carries
 * the meaning; the colour only repeats it, so it reads the same without colour.
 */
export function StatusPill({
  tone = 'neutral',
  icon: Icon,
  title,
  children,
}: {
  tone?: PillTone;
  icon?: LucideIcon;
  /** The full value, when the pill shows a shortened one. */
  title?: string;
  children: ReactNode;
}) {
  return (
    <span className={`status-pill tone-${tone}`} title={title}>
      {Icon && <Icon size={12} strokeWidth={2.2} aria-hidden="true" />}
      <span className="status-pill-text">{children}</span>
    </span>
  );
}
