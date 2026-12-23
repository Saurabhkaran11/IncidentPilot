import type { Metadata } from 'next';

import { Landing } from '../../src/views/Landing';

export const metadata: Metadata = {
  title: { absolute: 'IncidentPilot: the agent finds the cause, you approve the fix' },
};

export default function Page() {
  return <Landing />;
}
