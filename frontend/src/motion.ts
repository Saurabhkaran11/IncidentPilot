/**
 * Shared motion values, mirrored by the `--dur-*` / `--ease-*` custom
 * properties in styles.css so CSS transitions and Motion animations agree.
 *
 * House rules:
 *  - inside the product, motion answers an action or reports a state change
 *    and nothing loops for decoration. The public pages add entrances that
 *    play once (the headline, the value columns, the contour maps) and a
 *    picture that follows the scroll position;
 *  - distances stay small (a few pixels) -- this is an operations tool;
 *  - `MotionConfig reducedMotion="user"` in main.tsx drops transforms and
 *    layout animation for people who ask for less motion; opacity remains.
 */

import { useSyncExternalStore } from 'react';

import type { Transition, Variants } from 'motion/react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * The person's system setting, read straight from the media query. Use this
 * where reduced motion changes *behaviour* (skipping a timed sequence), so the
 * answer is a plain boolean from the first render and never flips for any
 * reason other than the setting itself changing.
 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

export const EASE_OUT = [0.2, 0.8, 0.2, 1] as const;
export const EASE_IN = [0.4, 0, 1, 1] as const;

export const DURATION = { fast: 0.12, base: 0.2, slow: 0.36 } as const;

/** Content arriving as it is scrolled to: quick start, long soft landing. */
export const EASE_REVEAL = [0.22, 1, 0.36, 1] as const;

export const enter: Transition = { duration: DURATION.base, ease: EASE_OUT };
export const exit: Transition = { duration: DURATION.fast, ease: EASE_IN };
export const spring: Transition = { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 };

/**
 * Scroll reveals on the public pages. A parent with `revealGroup` staggers
 * children that use `revealItem`; `useInView`-style triggering comes from
 * `whileInView` on the parent. With reduced motion, MotionConfig drops the
 * lift and only the fade remains.
 */
export const revealItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_REVEAL } },
};

export const revealGroup: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.07 } },
};

/** Props for an element that reveals itself, or its children, once on scroll. */
export const revealOnScroll = {
  initial: 'hidden',
  whileInView: 'shown',
  viewport: { once: true, amount: 0.2 },
} as const;

/** A screen replacing another screen. */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASE_OUT } },
  exit: { opacity: 0, transition: exit },
};

/**
 * A public or sign-in page arriving: opacity only. These pages draw the sky on
 * a position: fixed layer, and any transform on an ancestor would size that
 * layer to the whole page for the length of the fade.
 */
export const publicPageVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.slow, ease: EASE_OUT } },
};

/** An item joining or leaving a list. */
export const itemVariants: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition: enter },
  exit: { opacity: 0, transition: exit },
};

/** A menu or popover opening from its trigger. */
export const popoverVariants: Variants = {
  initial: { opacity: 0, scale: 0.97, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: DURATION.fast, ease: EASE_OUT } },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.09, ease: EASE_IN } },
};

/** Content that grows into place, such as an inline error or a new panel. */
export const revealVariants: Variants = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto', transition: enter },
  exit: { opacity: 0, height: 0, transition: exit },
};
