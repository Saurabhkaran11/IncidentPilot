import type { ReactNode } from 'react';

import { cx } from './cx';

export interface ReceiptColumn<T> {
  key: string;
  header: string;
  /** A CSS width. Every column but the last has a fixed one, so nothing shifts as rows change. */
  width?: string;
  align?: 'left' | 'right';
  /** Set a column in the mono face (ids, versions, timestamps, durations). */
  mono?: boolean;
  /** Free text (a detail, a message): wraps onto more lines instead of being cut off. Ids and times stay on one line. */
  wrap?: boolean;
  cell: (row: T) => ReactNode;
}

/**
 * Rows of ids, outcomes and times as a fixed-layout table. Columns have fixed
 * widths and tabular numerals, so a status changing from "Replaying" to
 * "Completed" moves nothing. On a narrow screen the table scrolls sideways
 * inside its own labelled region, which can be focused and scrolled from the
 * keyboard; the page itself never scrolls sideways.
 */
export function ReceiptTable<T>({
  label,
  columns,
  rows,
  rowKey,
  minWidth = 560,
  className,
}: {
  /** Names the scroll region, e.g. "Per-request outcomes". */
  label: string;
  columns: ReceiptColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  minWidth?: number;
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cx('max-w-full overflow-x-auto rounded-card border border-line bg-surface', className)}
    >
      <table className="w-full table-fixed border-collapse text-left text-[13px] tabular-nums" style={{ minWidth }}>
        <caption className="sr-only">{label}</caption>
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={column.width ? { width: column.width } : undefined} />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-line bg-subtle">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cx(
                  'px-3 py-2 text-xs font-medium text-ink-muted',
                  column.align === 'right' ? 'text-right' : 'text-left',
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-line last:border-b-0">
              {columns.map((column) => {
                const content = column.cell(row);
                return (
                  <td
                    key={column.key}
                    // A single-line cell that gets cut off keeps its full text in the tooltip.
                    title={!column.wrap && typeof content === 'string' ? content : undefined}
                    className={cx(
                      'px-3 py-2 text-ink',
                      column.wrap
                        ? 'align-top whitespace-normal break-words'
                        : 'overflow-hidden align-middle text-ellipsis whitespace-nowrap',
                      column.mono && 'font-mono',
                      column.align === 'right' && 'text-right',
                    )}
                  >
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
