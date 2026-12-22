import type { ReactNode } from 'react';

import { PageEnter } from '../../src/components/PageEnter';

// A template mounts again for each new screen, so every public page fades in.
export default function Template({ children }: { children: ReactNode }) {
  return <PageEnter>{children}</PageEnter>;
}
