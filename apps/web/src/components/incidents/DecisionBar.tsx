import { FileSearch, FingerprintPattern, GitCommitVertical, ShieldCheck } from 'lucide-react';

import { shortHash } from '../../format';
import { useNow } from '../../hooks';
import type { Incident } from '../../types';
import { Expiry, usePlan } from '../pipeline/Approvals';
import { AliasDiff } from './DecisionQueue';

/** Moves to a section and puts focus on its heading, so keyboard users land there too. */
function jumpTo(headingId: string) {
  const heading = document.getElementById(headingId);
  if (!heading) return;
  heading.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

/**
 * The decision at a glance, above the sections: what the plan changes, how
 * long it stays valid, and what the approval is pinned to. Approving and
 * rejecting stay in the Decision section, behind its confirmation.
 */
export function DecisionBar({ incident }: { incident: Incident }) {
  const { plan, error } = usePlan(incident.incident_id, `${incident.version}:${incident.active_plan_id ?? ''}`);
  const now = useNow(1000);
  if (incident.state !== 'awaiting_approval') return null;

  const expired = plan ? Date.parse(plan.presentation.expires_at) <= now : false;

  return (
    <section className={`decision-bar${expired ? ' expired' : ''}`} aria-labelledby="decision-bar-heading">
      <div className="decision-bar-head">
        <h2 id="decision-bar-heading">
          <ShieldCheck size={16} aria-hidden="true" />
          {expired ? 'Plan expired' : 'Decision needed'}
        </h2>
        <div className="decision-bar-actions">
          <button type="button" className="button primary small" onClick={() => jumpTo('decision-heading')}>
            Review plan
          </button>
          <button type="button" className="button small" onClick={() => jumpTo('evidence-heading')}>
            <FileSearch size={14} aria-hidden="true" /> View evidence
          </button>
        </div>
      </div>

      {error ? (
        <p className="decision-bar-note" role="alert">
          The plan did not load: {error.message}
        </p>
      ) : !plan ? (
        <p className="decision-bar-note">Loading the plan…</p>
      ) : (
        <ul className="decision-checks" aria-label="Plan checks">
          <li>
            <span className="check-label">Change</span>
            <AliasDiff plan={plan} />
          </li>
          <li>
            <span className="check-label">Time left</span>
            <Expiry plan={plan} now={now} />
          </li>
          <li>
            <span className="check-label">
              <FingerprintPattern size={13} aria-hidden="true" /> Plan fingerprint
            </span>
            <code title={plan.plan_digest}>{shortHash(plan.plan_digest)}</code>
          </li>
          <li>
            <span className="check-label">
              <GitCommitVertical size={13} aria-hidden="true" /> Pinned to
            </span>
            <span>incident version {incident.version}</span>
          </li>
        </ul>
      )}
    </section>
  );
}
