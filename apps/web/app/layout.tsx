import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import '../src/styles';

export const metadata: Metadata = {
  title: 'IncidentPilot',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* The stylesheets size and lay out the app from #root, as in the Vite build. */}
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
