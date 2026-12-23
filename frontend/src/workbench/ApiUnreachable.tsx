'use client';

import type { ApiError } from '../api';
import { TokenControl } from '../components/AppShell';

export function ApiUnreachable({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const python = navigator.userAgent.includes('Windows') ? '.venv/Scripts/python' : '.venv/bin/python';
  const needsToken = error.status === 401 || error.code === 'UNAUTHENTICATED';
  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <div className="alert error" role="alert">
          <span aria-hidden="true">!</span>
          {needsToken ? (
            <div className="body">
              <h4>This deployment needs the operator token</h4>
              <p>
                Live mode only answers requests that carry the token the control API printed when it started. Paste it
                here. It is kept in memory for this tab only.
              </p>
              <TokenControl onChange={onRetry} />
            </div>
          ) : (
            <div className="body">
              <h4>Cannot reach the IncidentPilot control API</h4>
              <p>{error.message}</p>
              <p>
                Start it with <code>{python} scripts/run_api.py</code> and the worker with{' '}
                <code>{python} scripts/run_worker.py</code>.
              </p>
              <button type="button" className="button small" onClick={onRetry}>
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
