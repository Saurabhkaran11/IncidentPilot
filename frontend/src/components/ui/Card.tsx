import { useId } from 'react';
import type { ElementType, HTMLAttributes, ReactNode } from 'react';

import { cx } from './cx';

type Density = 'compact' | 'regular';

/**
 * A white surface with a hairline and an 8px corner. The optional header puts
 * a title on the left and actions on the right, separated from the body by a
 * hairline. Depth comes from the hairline, not a shadow.
 */
export function Card({
  as: Tag = 'section',
  title,
  actions,
  headingLevel: Heading = 'h2',
  density = 'regular',
  flush = false,
  className,
  bodyClassName,
  children,
  ...rest
}: {
  as?: ElementType;
  title?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 'h2' | 'h3' | 'h4';
  density?: Density;
  /** No body padding: for a table or list that runs edge to edge. */
  flush?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, 'title' | 'className'>) {
  const headingId = useId();
  const pad = density === 'compact' ? 'px-3 py-2.5' : 'px-4 py-4';
  const headPad = density === 'compact' ? 'px-3 py-2' : 'px-4 py-3';
  return (
    <Tag
      className={cx('rounded-card border border-line bg-surface text-ink shadow-card', className)}
      aria-labelledby={title ? headingId : undefined}
      {...rest}
    >
      {title && (
        <header className={cx('flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line', headPad)}>
          <Heading id={headingId} className="text-sm font-semibold text-ink">
            {title}
          </Heading>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cx(!flush && pad, bodyClassName)}>{children}</div>
    </Tag>
  );
}
