'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';

import { publicPageVariants } from '../motion';
import { useRoute, viewKey } from '../router';
import { enterView } from '../workbench/enterView';

/**
 * A public or sign-in screen arriving: a short fade, and focus on its heading
 * when the person got here by navigating. Used from a template.tsx, so it
 * mounts again for every new screen.
 */
export function PageEnter({ children }: { children: ReactNode }) {
  const name = viewKey(useRoute());
  return (
    <motion.div ref={enterView(name)} variants={publicPageVariants} initial="initial" animate="animate">
      {children}
    </motion.div>
  );
}
