import type { Metadata, Viewport } from 'next';
import { Figtree, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import type { ReactNode } from 'react';

// The existing stylesheets first, then the design tokens, which override
// the variables those sheets read (see app/styles/tokens.css).
import '../src/styles';
import './styles/tokens.css';

import { Providers } from './providers';

// Figtree for the public site and auth pages, Instrument Sans for the console, JetBrains Mono for IDs, versions and
// times. Self-hosted by Next at build time; tokens.css picks between the two sans faces (--font-sans).
const figtree = Figtree({ subsets: ['latin'], display: 'swap', variable: '--font-figtree' });
const instrumentSans = Instrument_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-instrument-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-jetbrains-mono' });

export const metadata: Metadata = {
  title: {
    default: 'IncidentPilot: the agent finds the cause, you approve the fix',
    template: '%s | IncidentPilot',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${instrumentSans.variable} ${mono.variable}`}>
      <body>
        {/* The stylesheets size and lay out the app from #root. */}
        <div id="root">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
