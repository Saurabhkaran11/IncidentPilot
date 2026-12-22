import { MotionConfig } from 'motion/react';

import App from './App';
import { AuthProvider } from './auth';

/** The whole client app with its providers. Rendered in the browser only. */
export default function Root() {
  return (
    // "user" drops transform and layout animation for people who ask their
    // system for reduced motion; opacity changes remain.
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <App />
      </AuthProvider>
    </MotionConfig>
  );
}
