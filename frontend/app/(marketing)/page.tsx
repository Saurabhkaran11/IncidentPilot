import type { Metadata } from 'next';

import { Landing } from '../../src/views/Landing';

export const metadata: Metadata = {
  title: { absolute: 'IncidentPilot: find the cause, approve the rollback' },
};

export default function Page() {
  return <Landing />;
}
