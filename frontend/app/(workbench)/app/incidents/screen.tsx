'use client';

import type { ReactNode } from 'react';

import { useRoute } from '../../../../src/router';
import { Workbench } from '../../../../src/views/Workbench';
import { useWorkbench } from '../../../../src/workbench/context';

/**
 * Draws the Workbench for /app/incidents and /app/incidents/<id>. The pages
 * below only set the title. Other addresses under this folder (the receipt)
 * draw their own page.
 */
export function IncidentsScreen({ children }: { children: ReactNode }) {
  const route = useRoute();
  const { capabilities, list, demo } = useWorkbench();
  if (route.name !== 'incidents') return children;
  return <Workbench capabilities={capabilities} list={list} demo={demo} selectedId={route.incidentId} />;
}
