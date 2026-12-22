'use client';

import { ArrowLeft } from 'lucide-react';

import { useIncidentStream } from '../../../../../../src/hooks';
import { ReceiptSection } from '../../../../../../src/components/ReceiptSection';
import { Button } from '../../../../../../src/components/ui/Button';
import { paths, useRoute } from '../../../../../../src/router';

/** One incident's recovery receipt on its own page, for sharing and printing. */
export function ReceiptScreen() {
  const route = useRoute();
  const id = route.name === 'receipt' ? route.incidentId : null;
  // The incident is polled while it is still working, so a receipt page opened
  // early fills in by itself once the run finishes.
  const { incident, error, loading, reload } = useIncidentStream(id);

  if (!id) return null;
  const missing = error !== null && error.status === 404;

  return (
    <main className="overview" id="content" tabIndex={-1}>
      <div className="overview-wrap">
        <header className="mb-4 border-b border-line pb-4">
          <a className="inline-flex items-center gap-1.5 text-[13px] font-medium" href={paths.incident(id)}>
            <ArrowLeft size={14} aria-hidden="true" />
            Back to the incident
          </a>
          <h1 className="mt-2 flex flex-wrap items-baseline gap-x-3 text-2xl font-semibold tracking-tight text-ink">
            Receipt <code className="font-mono text-lg font-medium tabular-nums text-ink-muted">{id}</code>
          </h1>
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
                <Button size="sm" onClick={reload}>
                  Try again
                </Button>
              )}
            </div>
          </div>
        )}

        {incident && <ReceiptSection incident={incident} headingLevel="h2" />}
      </div>
    </main>
  );
}
