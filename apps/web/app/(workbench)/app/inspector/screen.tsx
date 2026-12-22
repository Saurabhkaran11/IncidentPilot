'use client';

import { Inspector } from '../../../../src/views/Inspector';
import { useWorkbench } from '../../../../src/workbench/context';

export function InspectorScreen() {
  const { capabilities, list } = useWorkbench();
  return <Inspector capabilities={capabilities} list={list} />;
}
