'use client';

import { History } from '../../../../src/views/Analytics';
import { useWorkbench } from '../../../../src/workbench/context';

export function HistoryScreen() {
  const { capabilities, list } = useWorkbench();
  return <History capabilities={capabilities} list={list} />;
}
