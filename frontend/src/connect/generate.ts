import type { ConnectDraft } from './types';
import { slugify } from './validate';

/** The `AppConfig` keys of backend/packages/domain/config.py, in field order. */
export const APP_CONFIG_KEYS: string[] = [
  'app_id',
  'workspace_id',
  'label',
  'region',
  'account_id',
  'function_name',
  'alias_name',
  'log_group_name',
  'expected_results_table_ref',
  'forbidden_results_table_ref',
  'processor_role_fingerprint',
  'runbook_id',
  'schema_version',
];

export type PolicyDocument = {
  Version: '2012-10-17';
  Statement: { Sid: string; Effect: 'Allow'; Action: string[]; Resource: string[] }[];
};

/** SHA-256 hex of the role ARN, the same value hashlib.sha256(arn.encode()).hexdigest() gives. */
export async function roleFingerprint(roleArn: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(roleArn));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function buildAppConfig(d: ConnectDraft): Promise<Record<string, string>> {
  return {
    app_id: slugify(d.label),
    workspace_id: slugify(d.workspace),
    label: d.label,
    region: d.region,
    account_id: d.accountId,
    function_name: d.functionName,
    alias_name: d.aliasName,
    log_group_name: d.logGroup,
    expected_results_table_ref: d.resultsTable,
    forbidden_results_table_ref: d.forbiddenTable,
    processor_role_fingerprint: await roleFingerprint(d.roleArn),
    runbook_id: 'document-alias-rollback-v1',
    schema_version: '1.0',
  };
}

function arns(d: ConnectDraft) {
  const fn = `arn:aws:lambda:${d.region}:${d.accountId}:function:${d.functionName}`;
  const logs = `arn:aws:logs:${d.region}:${d.accountId}:log-group:${d.logGroup}`;
  return {
    functionArns: [fn, `${fn}:*`],
    aliasArn: `${fn}:${d.aliasName}`,
    logArns: [logs, `${logs}:*`],
    tableArn: `arn:aws:dynamodb:${d.region}:${d.accountId}:table:${d.resultsTable}`,
  };
}

/** Read-only investigator. Mirrors infra/lib/incidentpilot-stack.ts without the Bedrock statement. */
export function buildInvestigatorPolicy(d: ConnectDraft): PolicyDocument {
  const a = arns(d);
  return {
    Version: '2012-10-17',
    Statement: [
      { Sid: 'ReadLogs', Effect: 'Allow', Action: ['logs:FilterLogEvents', 'logs:GetLogEvents', 'logs:DescribeLogStreams'], Resource: a.logArns },
      { Sid: 'ReadFunction', Effect: 'Allow', Action: ['lambda:GetAlias', 'lambda:GetFunctionConfiguration', 'lambda:ListVersionsByFunction'], Resource: a.functionArns },
      { Sid: 'ReadResults', Effect: 'Allow', Action: ['dynamodb:GetItem'], Resource: [a.tableArn] },
    ],
  };
}

/** Executor: moves one alias, runs the canary, reads the result. */
export function buildExecutorPolicy(d: ConnectDraft): PolicyDocument {
  const a = arns(d);
  return {
    Version: '2012-10-17',
    Statement: [
      { Sid: 'MoveAlias', Effect: 'Allow', Action: ['lambda:UpdateAlias', 'lambda:GetAlias'], Resource: [a.aliasArn] },
      { Sid: 'Canary', Effect: 'Allow', Action: ['lambda:InvokeFunction'], Resource: [a.aliasArn] },
      { Sid: 'VerifyResult', Effect: 'Allow', Action: ['dynamodb:GetItem'], Resource: [a.tableArn] },
    ],
  };
}

const FILE_NAMES = (appId: string) => [
  `${appId}.app.json`,
  'investigator-policy.json',
  'executor-policy.json',
  `${appId}.setup.md`,
];

/** Plain-language summary for the customer's team. Says what this is and is not. */
export function buildSetupSummary(d: ConnectDraft): string {
  const appId = slugify(d.label);
  const approvers = d.approvers.filter((a) => a.trim() !== '');
  const lines = [
    `# Setup summary: ${d.label}`,
    '',
    '> Preview. IncidentPilot cannot connect to your AWS account from the site yet. These files are for your team to review; nothing has been connected, watched or changed.',
    '',
    '## Who and where',
    '',
    `- Company: ${d.company}`,
    `- Workspace: ${d.workspace} (workspace_id: ${slugify(d.workspace)})`,
    `- Environment: ${d.environment}`,
    '',
    '## Approvers',
    '',
    ...approvers.map((a) => `- ${a}`),
    '',
    'Approvers are not enforced yet: the backend currently has one shared operator, so this list is recorded here only.',
    '',
    '## Values',
    '',
    `- Application ID (app_id): ${appId}`,
    `- Display name: ${d.label}`,
    `- AWS account ID: ${d.accountId}`,
    `- Region: ${d.region}`,
    `- Lambda function: ${d.functionName}`,
    `- Alias: ${d.aliasName}`,
    `- Execution role ARN: ${d.roleArn}`,
    `- CloudWatch log group: ${d.logGroup}`,
    `- DynamoDB results table: ${d.resultsTable}`,
    `- Table the function must never write to: ${d.forbiddenTable}`,
    '- Runbook: document-alias-rollback-v1',
    '- Plan expiry: 10 minutes',
    '',
    '## Files',
    '',
    ...FILE_NAMES(appId).map((n) => `- ${n}`),
    '',
    'The investigator policy has no model-access statement; which model or investigator runs, and in which account, is decided when a real connection is set up.',
    '',
    '## Next steps',
    '',
    '1. Review the four files with your team.',
    '2. Check each policy against what your team allows.',
    '3. Connecting a real AWS account is not available from the site yet. Nothing here has been applied.',
    '',
  ];
  return lines.join('\n');
}

export async function generateFiles(d: ConnectDraft): Promise<{ name: string; contents: string }[]> {
  const cfg = await buildAppConfig(d);
  const [appName, invName, exeName, setupName] = FILE_NAMES(cfg.app_id);
  const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;
  return [
    { name: appName, contents: json(cfg) },
    { name: invName, contents: json(buildInvestigatorPolicy(d)) },
    { name: exeName, contents: json(buildExecutorPolicy(d)) },
    { name: setupName, contents: buildSetupSummary(d) },
  ];
}
