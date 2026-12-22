import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
// Signed-in dashboard only; the browser fetches it only where it is used.
import '@fontsource-variable/plus-jakarta-sans/wght.css';

import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { AuthProvider } from './auth';
import './styles.css';
import './styles/site.css';
import './styles/app.css';
import './styles/glass.css';

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing from index.html');

createRoot(container).render(
  <StrictMode>
    {/* "user" drops transform and layout animation for people who ask their
        system for reduced motion; opacity changes remain. */}
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <App />
      </AuthProvider>
    </MotionConfig>
  </StrictMode>,
);
