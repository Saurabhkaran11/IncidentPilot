'use client';

import { Performance } from '../../../../src/views/Analytics';
import { useWorkbench } from '../../../../src/workbench/context';

export function PerformanceScreen() {
  const { capabilities, list } = useWorkbench();
  return <Performance capabilities={capabilities} list={list} />;
}
