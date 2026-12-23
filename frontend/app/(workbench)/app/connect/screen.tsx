'use client';

import { useAuth } from '../../../../src/auth';
import { Connect } from '../../../../src/views/Connect';

export function ConnectScreen() {
  const { account } = useAuth();
  // A different account is a different draft: remount so nothing carries over.
  return <Connect key={account?.id ?? ''} />;
}
