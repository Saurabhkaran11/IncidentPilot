import { CheckCircle2, CircleDot, Hourglass, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';

import { cx } from './cx';

/**
 * awaiting   amber  a person must decide
 * attention  red    stopped, refused, failed
 * progress   blue   running or investigating
 * recovered  green  verified
 * neutral    grey   anything else (rejected, expired, not started)
 */
export type PillTone = 'awaiting' | 'attention' | 'progress' | 'recovered' | 'neutral';

const TONES: Record<PillTone, { classes: string; icon: LucideIcon | null }> = {
  awaiting: { classes: 'border-amber-line bg-amber-soft text-amber', icon: Hourglass },
  attention: { classes: 'border-red-line bg-red-soft text-red', icon: TriangleAlert },
  progress: { classes: 'border-blue-line bg-blue-soft text-blue', icon: CircleDot },
  recovered: { classes: 'border-green-line bg-green-soft text-green', icon: CheckCircle2 },
  neutral: { classes: 'border-line bg-subtle text-ink-muted', icon: null },
};

/**
 * A short state label: an icon (or a dot) and a word or two. The words carry
 * the meaning; the colour only repeats it, so it reads the same without colour.
 */
export function StatusPill({
  tone = 'neutral',
  icon,
  title,
  className,
  children,
  ...rest
}: {
  tone?: PillTone;
  /** Overrides the tone's icon. */
  icon?: LucideIcon;
  /** The full value, when the pill shows a shortened one. */
  title?: string;
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLSpanElement>, 'title' | 'className' | 'children'>) {
  const spec = TONES[tone];
  const Icon = icon ?? spec.icon;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-control border px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap',
        spec.classes,
        className,
      )}
      title={title}
      {...rest}
    >
      {Icon ? (
        <Icon size={12} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
      ) : (
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      )}
      <span>{children}</span>
    </span>
  );
}
