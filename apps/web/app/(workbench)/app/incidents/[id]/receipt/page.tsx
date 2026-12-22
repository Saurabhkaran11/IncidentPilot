import type { Metadata } from 'next';

import { ReceiptScreen } from './screen';

export const metadata: Metadata = { title: 'Receipt' };

export default function Page() {
  return <ReceiptScreen />;
}
