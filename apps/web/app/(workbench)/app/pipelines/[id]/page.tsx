import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'Pipelines' };

// Drawn by the layout, so the screen stays mounted when a run is picked.
// An id the router would not accept (`abc.def`) is a page that does not exist.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]+$/.test(id)) notFound();
  return null;
}
