import { AnimatePresence, motion } from 'motion/react';

import { STATE_META, formatDateTime } from '../format';
import { DURATION, EASE_OUT, revealVariants } from '../motion';
import { paths } from '../router';
import type { IncidentStreamState } from '../hooks';
import { StateBadge } from './Badge';
import { DecisionSection } from './DecisionSection';
import { DecisionBar } from './incidents/DecisionBar';
import { EvidenceSection } from './EvidenceSection';
import { ImpactSection } from './ImpactSection';
import { ReceiptSection, receiptExpected } from './ReceiptSection';

const SECTIONS = [
  { id: 'impact-heading', label: 'Impact' },
  { id: 'evidence-heading', label: 'Evidence' },
  { id: 'decision-heading', label: 'Decision' },
  { id: 'receipt-heading', label: 'Receipt' },
];

/* Buttons, not links: the app routes on the URL hash, so an in-page #anchor would navigate away. */
function SectionNav() {
  return (
    <nav className="section-nav" aria-label="Incident sections">
      {SECTIONS.map((section) => (
        <button
          key={section.id}
          type="button"
          className="section-nav-link"
          onClick={() => {
            const target = document.getElementById(section.id);
            if (!target) return;
            const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          }}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}

export function IncidentDetail({
  stream,
  onChanged,
}: {
  stream: IncidentStreamState;
  onChanged: () => void;
}) {
  const { incident, loading, error, live } = stream;

  if (loading && !incident) {
    return (
      <div className="section" aria-busy="true" aria-label="Loading incident">
        <div className="section-body">
          <div className="skeleton" style={{ width: '35%', height: 22 }} />
          <div className="skeleton" style={{ width: '70%' }} />
          <div className="skeleton" />
          <div className="skeleton" style={{ width: '55%' }} />
        </div>
      </div>
    );
  }

  if (error && !incident) {
    return (
      <div className="alert error" role="alert">
        <span aria-hidden="true">!</span>
        <div className="body">
          <h2>Could not load this incident</h2>
          <p>{error.message}</p>
          <button type="button" className="button small" onClick={onChanged}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!incident) return null;

  const meta = STATE_META[incident.state];

  return (
    <>
      <div className="incident-head">
        <h1>
          {incident.impact.failed_requests} failed request
          {incident.impact.failed_requests === 1 ? '' : 's'} in {incident.app_id}
        </h1>
        {/* The badge is the incident's state changing in front of you, so the
            old state leaves before the new one arrives. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={incident.state}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: DURATION.fast, ease: EASE_OUT }}
          >
            <StateBadge state={incident.state} />
          </motion.span>
        </AnimatePresence>
        <p className="incident-meta">
          <code>{incident.incident_id}</code>
          <span>Version {incident.version}</span>
          <span>Updated {formatDateTime(incident.updated_at)}</span>
        </p>
      </div>

      {/* One live region for every in-flight state, so a screen reader hears
          progress without the page re-announcing everything. */}
      <div aria-live="polite">
        <AnimatePresence initial={false}>
          {live && (
            <motion.div variants={revealVariants} initial="initial" animate="animate" exit="exit" style={{ overflow: 'hidden' }}>
              <div className="alert info">
                <span className="spinner" aria-hidden="true" />
                <div className="body">
                  <h2>{meta.label}</h2>
                  <p>{meta.blurb}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {error && incident && (
        <div className="alert warn" role="status">
          <span aria-hidden="true">!</span>
          <div className="body">
            <p>
              Showing the last known state — the last refresh failed: {error.message}
            </p>
          </div>
        </div>
      )}

      <DecisionBar incident={incident} />
      <SectionNav />
      <ImpactSection incident={incident} />
      <EvidenceSection incidentId={incident.incident_id} diagnosis={incident.diagnosis} />
      <DecisionSection incident={incident} onChanged={onChanged} />
      <ReceiptSection incident={incident} headingLevel="h2" />
      {receiptExpected(incident) && (
        <p>
          <a href={paths.receipt(incident.incident_id)}>Open receipt page</a>
        </p>
      )}
    </>
  );
}
