import type { Metadata } from 'next';

import { PlaybooksScreen } from './screen';

export const metadata: Metadata = { title: 'Playbooks' };

export default function Page() {
  return <PlaybooksScreen />;
}
