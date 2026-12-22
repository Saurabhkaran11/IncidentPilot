import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';

import '../../styles/ui.css';

export type GlassTone = 'neutral' | 'blue' | 'amber' | 'green' | 'red';

type GlassCardProps<T extends ElementType> = {
  /** The element to render: a section by default, or details, aside, div… */
  as?: T;
  /** A tinted rim and wash for a card that carries a state (amber: waiting on a person). */
  tone?: GlassTone;
  /** Tighter padding, for one-line strips and compact disclosures. */
  compact?: boolean;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>;

/**
 * The one glass surface of the workspace: a translucent fill, a 1px rim, a
 * soft shadow and a medium backdrop blur, all from the theme's glass tokens,
 * so Porcelain and Obsidian both work. Without backdrop-filter support it
 * falls back to the theme's solid fill.
 */
export function GlassCard<T extends ElementType = 'section'>({
  as,
  tone = 'neutral',
  compact = false,
  className,
  children,
  ...rest
}: GlassCardProps<T>) {
  const Tag: ElementType = as ?? 'section';
  const classes = ['ui-card', `tone-${tone}`, compact ? 'compact' : '', className ?? ''].filter(Boolean).join(' ');
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}
