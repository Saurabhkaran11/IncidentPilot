import type { ReactNode } from 'react';

import { IncidentsScreen } from './screen';

// The list and one incident share this layout, so moving between them keeps
// the Workbench (its filter, its open practice run) instead of mounting a new one.
export default function Layout({ children }: { children: ReactNode }) {
  return <IncidentsScreen>{children}</IncidentsScreen>;
}
