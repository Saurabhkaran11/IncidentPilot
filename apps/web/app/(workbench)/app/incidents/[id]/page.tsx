import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'Incidents' };

// Drawn by the layout, so the Workbench stays mounted between list and detail.
// An id the router would not accept (`abc.def`) is a page that does not exist.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]+$/.test(id)) notFound();
  return null;
}
