'use client';

import { createContext, useContext } from 'react';

import type { DemoRunState } from '../components/DemoPanel';
import type { IncidentListState } from '../hooks';
import type { Capabilities } from '../types';

export interface WorkbenchValue {
  capabilities: Capabilities | null;
  list: IncidentListState;
  /** Held above the screens so the walkthrough keeps its place between Overview and Incidents. */
  demo: DemoRunState;
}

export const WorkbenchContext = createContext<WorkbenchValue | null>(null);

/** What every screen behind sign-in reads. Only works below the workbench layout. */
export function useWorkbench(): WorkbenchValue {
  const value = useContext(WorkbenchContext);
  if (!value) throw new Error('useWorkbench must be used inside the workbench layout.');
  return value;
}
