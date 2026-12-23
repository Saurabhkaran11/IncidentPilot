import type { Metadata } from 'next';

import { AgentsScreen } from './screen';

export const metadata: Metadata = { title: 'AI agents' };

export default function Page() {
  return <AgentsScreen />;
}
