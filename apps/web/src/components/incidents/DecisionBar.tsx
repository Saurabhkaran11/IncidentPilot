import { FileSearch, FingerprintPattern, GitCommitVertical, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';

import { shortHash } from '../../format';
import { useNow } from '../../hooks';
import type { Incident } from '../../types';
import { Expiry, usePlan } from '../pipeline/Approvals';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { AliasDiff } from './DecisionQueue';

/**
 * Moves to a section and puts focus on its heading, so keyboard users land there too.
 *
 * The incident re-renders as it polls, and on a slow machine that can happen
 * between the click and the next frame: the heading we focused is replaced and
 * focus falls back to the page. So the heading is looked up again on each of the
 * next two frames and focused again if (and only if) focus was lost; a person who
 * has moved on to something else is left where they are.
 */
function jumpTo(headingId: string) {
  const heading = document.getElementById(headingId);
  if (!heading) return;
  heading.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const focusHeading = () => {
    const target = document.getElementById(headingId);
    if (!target) return;
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };
  focusHeading();
  const settle = (frames: number) => {
    if (frames === 0) return;
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body) focusHeading();
      settle(frames - 1);
    });
  };
  settle(2);
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <li className="grid min-w-0 gap-1 text-[13px] font-medium">
      <span className="inline-flex items-center gap-1.5 text-xs font-normal text-ink-muted">{label}</span>
      {children}
    </li>
  );
}

/**
 * The decision at a glance, pinned above the sections: what the plan changes,
 * how long it stays valid, and what the approval is pinned to. Approving and
 * rejecting stay in the Decision section, behind its confirmation.
 */
export function DecisionBar({ incident }: { incident: Incident }) {
  const { plan, error } = usePlan(incident.incident_id, `${incident.version}:${incident.active_plan_id ?? ''}`);
  const now = useNow(1000);
  if (incident.state !== 'awaiting_approval') return null;

  const expired = plan ? Date.parse(plan.presentation.expires_at) <= now : false;

  return (
    <section
      className={cx(
        'sticky top-0 z-10 mb-4 rounded-card border bg-surface',
        expired ? 'border-red-line' : 'border-amber-line',
      )}
      aria-labelledby="decision-bar-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <h2 id="decision-bar-heading" className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck size={16} aria-hidden="true" className={expired ? 'text-red-mark' : 'text-amber-mark'} />
          {expired ? 'Plan expired' : 'Decision needed'}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={() => jumpTo('decision-heading')}>
            Review plan
          </Button>
          <Button size="sm" icon={<FileSearch size={14} aria-hidden="true" />} onClick={() => jumpTo('evidence-heading')}>
            View evidence
          </Button>
        </div>
      </div>

      {error ? (
        <p className="m-0 border-t border-line px-4 py-3 text-[13px] text-red" role="alert">
          The plan did not load: {error.message}
        </p>
      ) : !plan ? (
        <p className="m-0 border-t border-line px-4 py-3 text-[13px] text-ink-muted">Loading the plan…</p>
      ) : (
        <ul
          className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-3 border-t border-line p-0 px-4 py-3 sm:grid-cols-2"
          aria-label="Plan checks"
        >
          <Fact label="Change">
            <AliasDiff plan={plan} />
          </Fact>
          <Fact label="Time left">
            <Expiry plan={plan} now={now} />
          </Fact>
          <Fact
            label={
              <>
                <FingerprintPattern size={13} aria-hidden="true" /> Plan fingerprint
              </>
            }
          >
            <code className="font-mono text-xs" title={plan.plan_digest}>
              {shortHash(plan.plan_digest)}
            </code>
          </Fact>
          <Fact
            label={
              <>
                <GitCommitVertical size={13} aria-hidden="true" /> Pinned to
              </>
            }
          >
            <span className="font-mono tabular-nums">incident version {incident.version}</span>
          </Fact>
        </ul>
      )}
    </section>
  );
}
