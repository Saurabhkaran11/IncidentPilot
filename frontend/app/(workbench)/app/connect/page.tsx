import type { Metadata } from 'next';

import { ConnectScreen } from './screen';

export const metadata: Metadata = { title: 'Connect a product' };

export default function Page() {
  return <ConnectScreen />;
}
