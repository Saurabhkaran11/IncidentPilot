import type { ReactNode } from 'react';

import { AuthGate } from '../../src/views/AuthGate';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthGate>{children}</AuthGate>;
}
