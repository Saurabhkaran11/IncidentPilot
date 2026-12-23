import { Plug, X } from 'lucide-react';
import { useCallback, useState, useSyncExternalStore } from 'react';

import { loadDraft } from '../../connect/draft';
import { paths } from '../../router';
import { CONNECT_PANEL_DISMISSED_PREFIX } from '../../storageKeys';
import { Button } from '../ui/Button';

// Same-tab writes do not fire `storage`, so dismissing tells listeners itself.
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function isDismissed(accountId: string): boolean {
  try {
    return localStorage.getItem(CONNECT_PANEL_DISMISSED_PREFIX + accountId) !== null;
  } catch {
    return false;
  }
}

function dismiss(accountId: string): void {
  try {
    localStorage.setItem(CONNECT_PANEL_DISMISSED_PREFIX + accountId, new Date().toISOString());
  } catch {
    /* storage unavailable: the panel hides for this visit only */
  }
  listeners.forEach((listener) => listener());
}

/**
 * "Connect your first product", above the board, until this account's wizard
 * draft has reached the review step or the person dismisses it. Demo incidents
 * do not hide it: fixture mode always has some.
 */
export function ConnectPanel({ accountId }: { accountId: string }) {
  // Hides the panel at once, even where storage cannot keep the choice.
  const [hiddenThisVisit, setHiddenThisVisit] = useState(false);
  const show = useSyncExternalStore(
    subscribe,
    () => !isDismissed(accountId) && !loadDraft(accountId)?.reachedReview,
    () => false,
  );
  const onDismiss = useCallback(() => {
    setHiddenThisVisit(true);
    dismiss(accountId);
  }, [accountId]);

  if (!show || hiddenThisVisit) return null;
  return (
    <section className="connect-panel" aria-labelledby="connect-panel-heading">
      <Plug size={18} aria-hidden="true" className="connect-panel-icon" />
      <div className="connect-panel-body">
        <h2 id="connect-panel-heading" className="connect-panel-title">
          Connect your first product
        </h2>
        <p className="connect-panel-text">
          The setup preview asks for what IncidentPilot needs from your AWS account and writes the files to review with
          your team. Nothing connects from it yet.
        </p>
      </div>
      <div className="connect-panel-actions">
        <Button variant="primary" size="sm" href={paths.connect}>
          Connect a product
        </Button>
        <button type="button" className="icon-button" onClick={onDismiss} aria-label="Dismiss">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
