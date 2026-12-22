'use client';

import { ButtonLink } from '../components/Button';
import { paths } from '../router';

export function NotFound() {
  return (
    <main className="not-found" id="main">
      <h1>This page does not exist</h1>
      <p>The address may be mistyped, or the page may have moved.</p>
      <ButtonLink variant="primary" href={paths.landing}>
        Go to the home page
      </ButtonLink>
    </main>
  );
}
