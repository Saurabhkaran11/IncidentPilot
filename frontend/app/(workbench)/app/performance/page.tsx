import type { Metadata } from 'next';

import { PerformanceScreen } from './screen';

export const metadata: Metadata = { title: 'Performance' };

export default function Page() {
  return <PerformanceScreen />;
}
