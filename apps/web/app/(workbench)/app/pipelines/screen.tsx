'use client';

import type { ReactNode } from 'react';

import { useRoute } from '../../../../src/router';
import { Pipelines } from '../../../../src/views/Pipelines';
import { useWorkbench } from '../../../../src/workbench/context';

/** Draws Pipelines for /app/pipelines and /app/pipelines/<id>. The pages only set the title. */
export function PipelinesScreen({ children }: { children: ReactNode }) {
  const route = useRoute();
  const { capabilities, list } = useWorkbench();
  if (route.name !== 'pipelines') return children;
  return <Pipelines capabilities={capabilities} list={list} selectedId={route.incidentId} />;
}
