import type { Metadata } from 'next';

import { NotesIndex } from '../../../src/views/Notes';

export const metadata: Metadata = { title: 'Field notes' };

export default function Page() {
  return <NotesIndex />;
}
