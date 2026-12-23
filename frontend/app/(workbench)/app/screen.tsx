'use client';

import { Overview } from '../../../src/views/Overview';
import { useWorkbench } from '../../../src/workbench/context';

export function OverviewScreen() {
  const { capabilities, list, demo } = useWorkbench();
  return <Overview capabilities={capabilities} list={list} demo={demo} />;
}
