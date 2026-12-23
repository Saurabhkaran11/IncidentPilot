import type { ReactNode } from 'react';

import { PipelinesScreen } from './screen';

// The run list and one run share this layout, so picking a run keeps the screen mounted.
export default function Layout({ children }: { children: ReactNode }) {
  return <PipelinesScreen>{children}</PipelinesScreen>;
}
