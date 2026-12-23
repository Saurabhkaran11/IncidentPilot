'use client';

import { Agents } from '../../../../src/views/Agents';
import { useWorkbench } from '../../../../src/workbench/context';

export function AgentsScreen() {
  const { capabilities, list } = useWorkbench();
  return <Agents capabilities={capabilities} list={list} />;
}
