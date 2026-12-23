'use client';

import { Settings } from '../../../../src/views/Console';
import { useWorkbench } from '../../../../src/workbench/context';

export function SettingsScreen() {
  const { capabilities } = useWorkbench();
  return <Settings capabilities={capabilities} />;
}
