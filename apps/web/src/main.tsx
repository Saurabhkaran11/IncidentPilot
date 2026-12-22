import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import Root from './Root';
import './styles';

// Vite entry, kept until the Next.js migration is finished (see docs/nextjs-migration-plan.md).
const container = document.getElementById('root');
if (!container) throw new Error('#root is missing from index.html');

createRoot(container).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
