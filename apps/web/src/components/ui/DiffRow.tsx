import type { ReactNode } from 'react';

import { cx } from './cx';

/**
 * One change as a label and `from → to`, in mono so versions line up:
 * `alias live   v7 → v6`. Render inside a <dl>.
 */
export function DiffRow({
  label,
  from,
  to,
  note,
  className,
}: {
  label: ReactNode;
  from: string;
  to: string;
  note?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-wrap items-baseline gap-x-4 gap-y-1', className)}>
      <dt className="min-w-24 text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-sm tabular-nums">
          <span className="text-ink-muted">{from}</span>
          <span aria-hidden="true" className="px-2 text-ink-faint">
            →
          </span>
          <span className="sr-only"> to </span>
          <span className="font-semibold text-ink">{to}</span>
        </span>
        {note && <span className="text-xs text-ink-muted">{note}</span>}
      </dd>
    </div>
  );
}
