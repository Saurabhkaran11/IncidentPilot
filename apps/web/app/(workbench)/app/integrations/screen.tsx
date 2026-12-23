'use client';

import { Integrations } from '../../../../src/views/Console';
import { useWorkbench } from '../../../../src/workbench/context';

export function IntegrationsScreen() {
  const { capabilities } = useWorkbench();
  return <Integrations capabilities={capabilities} />;
}
