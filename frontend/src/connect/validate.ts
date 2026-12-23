import { AWS_REGIONS } from './regions';
import type { ConnectDraft, FieldErrors, StepId } from './types';
import { STEPS } from './types';

/** Trim every string; trim approvers and drop empty ones. */
export function normalise(d: ConnectDraft): ConnectDraft {
  return {
    ...d,
    company: d.company.trim(),
    workspace: d.workspace.trim(),
    accountId: d.accountId.trim(),
    region: d.region.trim(),
    label: d.label.trim(),
    functionName: d.functionName.trim(),
    aliasName: d.aliasName.trim(),
    roleArn: d.roleArn.trim(),
    logGroup: d.logGroup.trim(),
    resultsTable: d.resultsTable.trim(),
    forbiddenTable: d.forbiddenTable.trim(),
    approvers: d.approvers.map((a) => a.trim()).filter((a) => a !== ''),
  };
}

/** Lowercase, runs of non [a-z0-9] become one hyphen, ends trimmed, at most 64 characters. */
export function slugify(text: string): string {
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  return slug.replace(/-+$/g, '');
}

const ACCOUNT_ID = /^\d{12}$/;
const FUNCTION_NAME = /^[A-Za-z0-9_-]{1,64}$/;
const ALIAS_NAME = /^(?!^[0-9]+$)[A-Za-z0-9_-]{1,128}$/;
const ROLE_NAME = /^[\w+=,.@/-]{1,64}$/;
const LOG_GROUP = /^[.\-_/#A-Za-z0-9]{1,512}$/;
const TABLE_NAME = /^[A-Za-z0-9_.-]{3,255}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The workspace and display name become workspace_id and app_id slugs, which must not be empty.
const NEEDS_SLUG = 'Use at least one letter or number.';
const TABLE_MESSAGE = 'Use 3 to 255 letters, numbers and . - _.';

function roleArnValid(d: ConnectDraft): boolean {
  const prefix = `arn:aws:iam::${d.accountId}:role/`;
  return ACCOUNT_ID.test(d.accountId) && d.roleArn.startsWith(prefix) && ROLE_NAME.test(d.roleArn.slice(prefix.length));
}

/** Validate one step's fields. Callers normalise first if they want trimming. */
export function validateStep(step: StepId, d: ConnectDraft): FieldErrors {
  const e: FieldErrors = {};
  switch (step) {
    case 'workspace':
      if (!d.company.trim()) e.company = 'Enter a company name.';
      if (!d.workspace.trim()) e.workspace = 'Enter a workspace name.';
      else if (!slugify(d.workspace)) e.workspace = NEEDS_SLUG;
      break;
    case 'account':
      if (!ACCOUNT_ID.test(d.accountId)) e.accountId = 'Enter the 12-digit AWS account ID.';
      if (!AWS_REGIONS.includes(d.region)) e.region = 'Choose a region.';
      break;
    case 'application':
      if (!d.label.trim()) e.label = 'Enter a display name.';
      else if (!slugify(d.label)) e.label = NEEDS_SLUG;
      if (!FUNCTION_NAME.test(d.functionName)) e.functionName = 'Use up to 64 letters, numbers, hyphens or underscores.';
      if (!ALIAS_NAME.test(d.aliasName)) e.aliasName = 'Use letters, numbers, hyphens or underscores, not only numbers.';
      if (!roleArnValid(d)) e.roleArn = `Enter the function's execution role ARN in account ${d.accountId}.`;
      break;
    case 'evidence':
      if (!LOG_GROUP.test(d.logGroup)) e.logGroup = 'Use up to 512 letters, numbers and . - _ / #.';
      if (!TABLE_NAME.test(d.resultsTable)) e.resultsTable = TABLE_MESSAGE;
      if (!TABLE_NAME.test(d.forbiddenTable)) e.forbiddenTable = TABLE_MESSAGE;
      else if (d.forbiddenTable === d.resultsTable) e.forbiddenTable = 'This must be a different table from the results table.';
      break;
    case 'approvers': {
      const list = d.approvers.map((a) => a.trim()).filter((a) => a !== '');
      if (list.length === 0) e.approvers = 'Add at least one approver.';
      else if (list.some((a) => !EMAIL.test(a))) e.approvers = 'Enter a valid email address.';
      break;
    }
    case 'review':
      break;
  }
  return e;
}

/** First step with any error, or null when every step is valid. */
export function firstInvalidStep(d: ConnectDraft): StepId | null {
  for (const step of STEPS) {
    if (Object.keys(validateStep(step, d)).length > 0) return step;
  }
  return null;
}
