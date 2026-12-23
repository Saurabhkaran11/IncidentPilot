import { useId, useState } from 'react';
import type { ReactNode } from 'react';

import { cx } from './cx';

export interface KpiItem {
  key: string;
  label: string;
  /** The figure, already formatted. Null means there is no data behind it: the strip shows a dash and `sub` says why. */
  value: ReactNode | null;
  /** One line under the value: the period, the sample size, or why there is no value. */
  sub?: ReactNode;
  /** A longer definition, shown as a tooltip on hover and keyboard focus (Escape dismisses it). */
  description?: string;
  /** Makes the cell a link. */
  href?: string;
  /** Makes the cell a toggle button (with `pressed`). */
  onClick?: () => void;
  pressed?: boolean;
  /** Colours the value: a count that needs a person (awaiting) or has failed (attention). */
  tone?: 'awaiting' | 'attention';
  /** A small change indicator after the sub text. */
  trend?: ReactNode;
}

const VALUE_TONE = { awaiting: 'text-amber', attention: 'text-red' } as const;

function Cell({ item, loading }: { item: KpiItem; loading: boolean }) {
  const tipId = useId();
  // Escape hides the definition without moving focus (WCAG 1.4.13); it returns on the next hover or focus.
  const [dismissed, setDismissed] = useState(false);
  const interactive = Boolean(item.href || item.onClick);

  const body = (
    <>
      <span className="block text-xs font-medium text-ink-muted">{item.label}</span>
      <span
        className={cx(
          'mt-1 block font-mono text-2xl leading-8 font-semibold tabular-nums',
          item.value === null ? 'text-ink-faint' : item.tone ? VALUE_TONE[item.tone] : 'text-ink',
        )}
      >
        {loading ? (
          <span
            role="img"
            aria-label="Loading"
            className="my-1 block h-6 w-14 rounded-control bg-subtle motion-safe:animate-pulse"
          />
        ) : item.value === null ? (
          '—'
        ) : (
          item.value
        )}
      </span>
      {!loading && (item.sub || item.trend) && (
        <span className="mt-0.5 block text-xs text-ink-faint">
          {item.sub}
          {item.trend && <span className="block">{item.trend}</span>}
        </span>
      )}
    </>
  );

  const cellClass = cx(
    'block h-full w-full border-0 bg-transparent px-4 py-3 text-left font-[inherit] text-inherit no-underline',
    interactive && 'cursor-pointer hover:bg-subtle',
    item.pressed && 'bg-brand-soft hover:bg-brand-soft',
  );

  return (
    <li
      className="group relative border-line [&:nth-child(even)]:border-l [&:nth-child(n+3)]:border-t lg:[&:not(:first-child)]:border-l lg:[&:nth-child(n+3)]:border-t-0"
      onKeyDown={interactive ? (event) => event.key === 'Escape' && setDismissed(true) : undefined}
      onMouseLeave={dismissed ? () => setDismissed(false) : undefined}
      onBlur={dismissed ? () => setDismissed(false) : undefined}
    >
      {item.href ? (
        <a className={cellClass} href={item.href} aria-describedby={item.description ? tipId : undefined}>
          {body}
        </a>
      ) : item.onClick ? (
        <button
          type="button"
          className={cellClass}
          onClick={item.onClick}
          aria-pressed={item.pressed}
          aria-describedby={item.description ? tipId : undefined}
        >
          {body}
        </button>
      ) : (
        <div className={cellClass}>{body}</div>
      )}
      {interactive && item.description && (
        <span
          role="tooltip"
          id={tipId}
          className={cx(
            'pointer-events-none absolute top-full left-3 z-20 mt-1 hidden w-64 max-w-[calc(100vw-2rem)] rounded-control border border-line bg-surface p-2 text-xs text-ink shadow-raised',
            // Two columns on a phone: the right-hand cells anchor to their right edge so the tip stays on screen.
            'group-[:nth-child(even)]:right-3 group-[:nth-child(even)]:left-auto lg:group-[:nth-child(even)]:right-auto lg:group-[:nth-child(even)]:left-3',
            !dismissed && 'group-focus-within:block group-hover:block',
          )}
        >
          {item.description}
        </span>
      )}
    </li>
  );
}

/**
 * Four figures in one hairline-divided strip: a label, a value in mono with
 * tabular numerals, and one line of context. A figure with no data behind it
 * shows a dash and says why in the context line; nothing here is estimated.
 */
export function KpiStrip({
  items,
  loading = false,
  className,
  label,
}: {
  items: KpiItem[];
  loading?: boolean;
  className?: string;
  /** Names the list for assistive technology when a page has more than one strip of figures. */
  label?: string;
}) {
  return (
    <ul
      className={cx(
        'm-0 grid list-none grid-cols-2 rounded-card border border-line bg-surface p-0 shadow-card lg:grid-cols-4',
        className,
      )}
      aria-busy={loading || undefined}
      aria-label={label}
    >
      {items.map((item) => (
        <Cell key={item.key} item={item} loading={loading} />
      ))}
    </ul>
  );
}
