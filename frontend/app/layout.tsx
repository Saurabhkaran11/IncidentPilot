import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Inter, JetBrains_Mono } from 'next/font/google';
import type { ReactNode } from 'react';

// The existing stylesheets first, then the design tokens, which override
// the variables those sheets read (see app/styles/tokens.css).
import '../src/styles';
import './styles/tokens.css';

import { Providers } from './providers';

// One sans and one mono for every route, plus a serif accent for the landing page. Self-hosted by Next at build time;
// the CSS variables are read by --font-sans and --font-mono in tokens.css.
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-jetbrains-mono' });
// One italic serif, used for a single accent phrase in the landing headline and nowhere else.
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: 'italic', display: 'swap', variable: '--font-instrument-serif' });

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
    <html lang="en" className={`${inter.variable} ${mono.variable} ${serif.variable}`}>
      <body>
        {/* The stylesheets size and lay out the app from #root. */}
        <div id="root">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
