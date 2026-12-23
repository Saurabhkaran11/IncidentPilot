import { CONNECT_DRAFT_PREFIX } from '../storageKeys';
import type { ConnectDraft } from './types';

export function emptyDraft(): ConnectDraft {
  return {
    version: 1,
    company: '',
    workspace: '',
    environment: 'production',
    accountId: '',
    region: '',
    label: '',
    functionName: '',
    aliasName: 'live',
    roleArn: '',
    logGroup: '',
    resultsTable: '',
    forbiddenTable: '',
    approvers: [''],
    reachedReview: false,
  };
}

const STRING_KEYS = [
  'company', 'workspace', 'accountId', 'region', 'label', 'functionName',
  'aliasName', 'roleArn', 'logGroup', 'resultsTable', 'forbiddenTable',
] as const;

function isDraft(v: unknown): v is ConnectDraft {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  if (o.version !== 1) return false;
  if (o.environment !== 'production' && o.environment !== 'staging') return false;
  if (typeof o.reachedReview !== 'boolean') return false;
  if (!Array.isArray(o.approvers) || !o.approvers.every((a) => typeof a === 'string')) return false;
  return STRING_KEYS.every((k) => typeof o[k] === 'string');
}

export function loadDraft(accountId: string): ConnectDraft | null {
  try {
    const raw = localStorage.getItem(CONNECT_DRAFT_PREFIX + accountId);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return isDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDraft(accountId: string, d: ConnectDraft): void {
  try {
    localStorage.setItem(CONNECT_DRAFT_PREFIX + accountId, JSON.stringify(d));
  } catch {
    /* storage unavailable or full: the draft just isn't kept */
  }
}

export function clearDraft(accountId: string): void {
  try {
    localStorage.removeItem(CONNECT_DRAFT_PREFIX + accountId);
  } catch {
    /* ignore */
  }
}
