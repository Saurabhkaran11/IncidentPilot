'use client';

import dynamic from 'next/dynamic';

import { bootEarly } from '../../src/boot';

// The app reads localStorage, window and the address as it starts, so it runs
// in the browser only for now (no server rendering), as in the Vite build.
const Root = dynamic(() => import('../../src/Root'), { ssr: false });

// Start the current screen's file and the first API requests alongside the app.
if (typeof window !== 'undefined') bootEarly();

export function ClientOnly() {
  return <Root />;
}
