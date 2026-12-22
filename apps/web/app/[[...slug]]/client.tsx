'use client';

import dynamic from 'next/dynamic';

// The app reads localStorage, window and the URL hash as it starts, so it runs
// in the browser only for now (no server rendering), as in the Vite build.
const Root = dynamic(() => import('../../src/Root'), { ssr: false });

export function ClientOnly() {
  return <Root />;
}
