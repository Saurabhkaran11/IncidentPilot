import { LoaderCircle } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

interface Shared {
  /** primary: the one decision on a screen. secondary: everything else. danger: reject, in red text. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and blocks repeat presses while the action is in flight. */
  busy?: boolean;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

export type ButtonProps = Shared &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> & {
    href?: undefined;
    ref?: Ref<HTMLButtonElement>;
  };

export type ButtonLinkProps = Shared &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className' | 'href'> & {
    href: string;
    ref?: Ref<HTMLAnchorElement>;
  };

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-control border font-medium leading-none whitespace-nowrap no-underline select-none ' +
  'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-action bg-action text-on-action hover:bg-action-hover hover:border-action-hover',
  secondary: 'border-line-control bg-surface text-ink hover:bg-subtle',
  ghost: 'border-transparent bg-transparent text-ink hover:bg-subtle',
  danger: 'border-line-control bg-surface text-red hover:bg-red-soft',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
};

export function buttonClasses(variant: ButtonVariant, size: ButtonSize, className?: string): string {
  return cx(BASE, VARIANTS[variant], SIZES[size], className);
}

function Content({ busy, icon, children }: Pick<Shared, 'busy' | 'icon' | 'children'>) {
  return (
    <>
      {busy ? <LoaderCircle size={14} aria-hidden="true" className="motion-safe:animate-spin" /> : icon}
      <span>{children}</span>
    </>
  );
}

function ButtonElement({
  variant = 'secondary',
  size = 'md',
  busy = false,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: Omit<ButtonProps, 'href'>) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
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
  variant = 'secondary',
  size = 'md',
  icon,
  busy: _busy,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <a className={buttonClasses(variant, size, className)} {...rest}>
      <Content icon={icon}>{children}</Content>
    </a>
  );
}

/**
 * The one button of the app. Pass `href` to render a link with the same look.
 * Focus is drawn by the global :focus-visible ring in tokens.css.
 */
export function Button(props: ButtonProps | ButtonLinkProps) {
  if (props.href !== undefined) return <ButtonLink {...props} />;
  return <ButtonElement {...props} />;
}
