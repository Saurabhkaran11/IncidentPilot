import type { Metadata } from 'next';

import { InspectorScreen } from './screen';

export const metadata: Metadata = { title: 'Collage inspector' };

export default function Page() {
  return <InspectorScreen />;
}
