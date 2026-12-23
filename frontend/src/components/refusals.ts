import type { Refusal } from './ui/RefusalRow';

/**
 * A refused decision is never retried silently. Each of these codes gets its
 * own explanation of *what changed*, and the only way forward is to reload and
 * look at the new plan.
 */
export const REFUSAL_EXPLANATIONS: Record<string, string> = {
  STALE_PLAN: 'This plan was superseded by a newer investigation. Reload to see the current plan.',
  PLAN_DIGEST_MISMATCH:
    'The plan stored on the server is not the plan shown here. Reload and review the current plan before approving.',
  STALE_INCIDENT_VERSION:
    'The incident changed after this page loaded, so your approval would have applied to an older picture of it. Reload and review what changed.',
  PLAN_EXPIRED: 'This plan expired before it was approved. Run a new investigation to get a fresh plan.',
  DECISION_CONFLICT: 'This plan already has a decision recorded, or the incident is no longer awaiting one.',
};

/** The rule's name, in a few words, for each code the API can refuse a decision with. */
const REFUSAL_RULES: Record<string, string> = {
  STALE_PLAN: 'Superseded plan',
  PLAN_DIGEST_MISMATCH: 'Plan fingerprint mismatch',
  STALE_INCIDENT_VERSION: 'Stale incident',
  PLAN_EXPIRED: 'Expired plan',
  DECISION_CONFLICT: 'Decision already recorded',
};

/** True only for the codes the API uses to refuse a decision on purpose. */
export function isRefusal(error: { code?: string }): boolean {
  return typeof error.code === 'string' && Object.hasOwn(REFUSAL_RULES, error.code);
}

/**
 * What to show when a decision request fails. A known refusal becomes a
 * "Refused" row: the rule, what the server said, and why it stopped. Anything
 * else (no network, a 500) is not a refusal and must not look like one: the
 * request may or may not have been recorded, so the person reloads before retrying.
 */
export function refusalFor(error: { code?: string; message?: string }): Refusal {
  if (isRefusal(error)) {
    const code = error.code as string;
    return {
      rule: REFUSAL_RULES[code],
      happened: error.message ?? '',
      why: REFUSAL_EXPLANATIONS[code],
      tone: 'attention',
    };
  }
  return {
    rule: error.code === 'NETWORK_UNAVAILABLE' ? 'Could not reach the API' : 'The API returned an error',
    happened: error.message || 'The request did not complete.',
    why: 'The decision may or may not have been recorded. Reload the incident to check its current state before trying again.',
    tone: 'attention',
    label: 'Not confirmed',
  };
}
