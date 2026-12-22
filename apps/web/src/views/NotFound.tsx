'use client';

import { Button } from '../components/ui/Button';
import { paths } from '../router';

export function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center gap-3 bg-canvas px-6 text-ink" id="main">
      <h1 className="text-2xl font-semibold tracking-tight">This page does not exist</h1>
      <p className="m-0 text-ink-muted">The address may be mistyped, or the page may have moved.</p>
      <Button variant="primary" href={paths.landing}>
        Go to the home page
      </Button>
    </main>
  );
}
