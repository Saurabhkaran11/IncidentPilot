import type { ReactNode } from 'react';

import { WorkbenchLayout } from '../../../src/workbench/WorkbenchLayout';

export default function Layout({ children }: { children: ReactNode }) {
  return <WorkbenchLayout>{children}</WorkbenchLayout>;
}
