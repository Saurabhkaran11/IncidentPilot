import { Children, isValidElement } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import '../../styles/ui.css';

/**
 * A list laid out as a grid that never leaves holes. Empty children (null,
 * false, undefined) are dropped before layout, the columns are auto-fit so a
 * short row stretches instead of leaving an empty track, and every cell has
 * min-width: 0 so long values truncate instead of widening the grid. With
 * nothing left it renders one compact line, or nothing at all.
 */
export function EmptyAwareGrid({
  children,
  min = 240,
  empty,
  label,
  className,
}: {
  children: ReactNode;
  /** The narrowest a cell may get, in pixels, before the grid drops a column. */
  min?: number;
  /** One line shown when there is nothing to list; omit to render nothing. */
  empty?: ReactNode;
  /** The list's accessible name. */
  label?: string;
  className?: string;
}) {
  const items = Children.toArray(children).filter((child) => child !== '' && child !== null);
  if (items.length === 0) return empty ? <p className="ea-empty">{empty}</p> : null;
  return (
    <ul
      className={['ea-grid', className ?? ''].filter(Boolean).join(' ')}
      style={{ '--ea-min': `${min}px` } as CSSProperties}
      aria-label={label}
    >
      {items.map((child, index) => (
        <li key={isValidElement(child) && child.key !== null ? child.key : index} className="ea-cell">
          {child}
        </li>
      ))}
    </ul>
  );
}
