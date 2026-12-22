'use client';

import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { ApiError, api } from '../../../../../../src/api';
import { ReceiptSection } from '../../../../../../src/components/ReceiptSection';
import { paths, useRoute } from '../../../../../../src/router';
import type { Incident } from '../../../../../../src/types';

/** One incident's recovery receipt on its own page, for sharing and printing. */
export function ReceiptScreen() {
  const route = useRoute();
  const id = route.name === 'receipt' ? route.incidentId : null;
  const [incident, setIncident] = useState<Incident | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!id) return () => undefined;
    let cancelled = false;
    setLoading(true);
    api
      .getIncident(id)
      .then((next) => {
        if (cancelled) return;
        setIncident(next);
        setError(null);
      })
      .catch((caught: ApiError) => {
        if (cancelled) return;
        setIncident(null);
        setError(caught);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(load, [load]);

  if (!id) return null;
  const missing = error !== null && error.status === 404;

  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <header className="page-header">
          <div className="page-header-text">
            <a className="back-link" href={paths.incident(id)}>
              <ArrowLeft size={16} aria-hidden="true" />
              Back to the incident
            </a>
            <h1>
              Receipt <code>{id}</code>
            </h1>
          </div>
        </header>

        {loading && !incident && !error && (
          <div aria-busy="true" aria-label="Loading">
            <div className="skeleton" style={{ width: '50%' }} />
            <div className="skeleton" />
          </div>
        )}

        {error && !incident && (
          <div className="alert error" role="alert">
            <span aria-hidden="true">!</span>
            <div className="body">
              <h4>{missing ? 'This incident does not exist' : 'Could not load this incident'}</h4>
              <p>{missing ? 'The address may be mistyped, or the incident may have been removed.' : error.message}</p>
              {!missing && (
                <button type="button" className="button small" onClick={load}>
                  Try again
                </button>
              )}
            </div>
          </div>
        )}

        {incident && <ReceiptSection incident={incident} />}
      </div>
    </main>
  );
}
