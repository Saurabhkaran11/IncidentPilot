import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ReceiptScreen } from './screen';

export const metadata: Metadata = { title: 'Receipt' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // An id the router would not accept (`abc.def`) is a page that does not exist.
  if (!/^[\w-]+$/.test(id)) notFound();
  return <ReceiptScreen />;
}
