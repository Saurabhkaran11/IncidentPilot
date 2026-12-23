export type Environment = 'production' | 'staging';

export type StepId = 'workspace' | 'account' | 'application' | 'evidence' | 'approvers' | 'review';

export const STEPS: StepId[] = ['workspace', 'account', 'application', 'evidence', 'approvers', 'review'];

export interface ConnectDraft {
  version: 1;
  company: string;
  workspace: string;
  environment: Environment;
  accountId: string;
  region: string;
  label: string;
  functionName: string;
  aliasName: string;
  roleArn: string;
  logGroup: string;
  resultsTable: string;
  forbiddenTable: string;
  approvers: string[];
  reachedReview: boolean;
}

export type FieldErrors = Partial<Record<keyof ConnectDraft, string>>;
