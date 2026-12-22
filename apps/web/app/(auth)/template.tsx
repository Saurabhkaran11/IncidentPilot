import type { ReactNode } from 'react';

import { PageEnter } from '../../src/components/PageEnter';

export default function Template({ children }: { children: ReactNode }) {
  return <PageEnter>{children}</PageEnter>;
}
