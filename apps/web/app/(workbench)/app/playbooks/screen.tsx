'use client';

import { Playbooks } from '../../../../src/views/Console';
import { useWorkbench } from '../../../../src/workbench/context';

export function PlaybooksScreen() {
  const { capabilities } = useWorkbench();
  return <Playbooks capabilities={capabilities} />;
}
