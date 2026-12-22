import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react';

type Variant = 'default' | 'primary' | 'danger' | 'ghost' | 'on-dark';
type Size = 'small' | 'medium' | 'large';

interface Shared {
  variant?: Variant;
  size?: Size;
  /** Shows a spinner and blocks repeat presses while the action is in flight. */
  busy?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}

function classes(variant: Variant, size: Size, busy: boolean, extra?: string): string {
  return [
    'button',
    variant !== 'default' && variant,
    size !== 'medium' && size,
    busy && 'is-busy',
    extra,
  ]
    .filter(Boolean)
    .join(' ');
}

function Content({ busy, icon, children }: Pick<Shared, 'busy' | 'icon' | 'children'>) {
  return (
    <>
      {busy ? <span className="spinner" aria-hidden="true" /> : icon}
      <span>{children}</span>
    </>
  );
}

/**
 * The press, hover and busy behaviour lives in CSS (`.button` in styles.css),
 * so plain `<button className="button">` elements elsewhere get the same feel.
 */
export function Button({
  variant = 'default',
  size = 'medium',
  busy = false,
  icon,
  children,
  className,
  disabled,
  type = 'button',
  ...rest
}: Shared & ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      type={type}
      className={classes(variant, size, busy, className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      <Content busy={busy} icon={icon}>
        {children}
      </Content>
    </button>
  );
}

/** A navigation link that looks like a button. */
export function ButtonLink({
  variant = 'default',
  size = 'medium',
  icon,
  children,
  className,
  ...rest
}: Omit<Shared, 'busy'> & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={classes(variant, size, false, className)} {...rest}>
      <Content icon={icon}>{children}</Content>
    </a>
  );
}
