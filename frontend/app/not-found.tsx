import type { Metadata } from 'next';

import { NotFound } from '../src/views/NotFound';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFoundPage() {
  return <NotFound />;
}
