import type { HTMLAttributes, PointerEvent } from 'react';

/**
 * A glass surface: translucent, blurring and saturating what is behind it,
 * with a highlight that follows the pointer the way light moves across a
 * curved pane.
 *
 * Use it for frames and chrome on the dark bands. Body text never sits
 * directly on glass; it sits on an opaque surface inside the frame, so
 * legibility does not depend on what happens to be behind.
 *
 * The highlight position is written straight to CSS custom properties, so
 * moving the pointer never re-renders React.
 */
export function Glass({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const track = (event: PointerEvent<HTMLDivElement>) => {
    const node = event.currentTarget;
    const box = node.getBoundingClientRect();
    node.style.setProperty('--mx', `${event.clientX - box.left}px`);
    node.style.setProperty('--my', `${event.clientY - box.top}px`);
  };

  return (
    <div className={`glass${className ? ` ${className}` : ''}`} onPointerMove={track} {...rest}>
      {children}
    </div>
  );
}

/** Still colour fields behind a coloured band. Glass needs colour nearby to read as glass. */
export function Ambient() {
  return (
    <div className="ambient" aria-hidden="true">
      <i className="ambient-warm" />
      <i className="ambient-cool" />
    </div>
  );
}
