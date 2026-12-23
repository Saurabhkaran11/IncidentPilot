import type { Metadata } from 'next';

import { HistoryScreen } from './screen';

export const metadata: Metadata = { title: 'Execution history' };

export default function Page() {
  return <HistoryScreen />;
}
