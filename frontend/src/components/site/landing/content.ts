/**
 * The landing page's words and lists, kept apart from the layout. Every line
 * here states what the product does today and nothing beyond it: an AWS
 * Lambda function behind an alias, a DynamoDB results table, CloudWatch Logs,
 * one runbook and a 10-minute plan lifetime. No customer names, figures,
 * certifications or prices.
 */

import type { Refusal } from '../../ui/RefusalRow';

/** How a recovery runs. Each step names who acts and what it may touch (docs/permissions.md). */
export const STEPS: { title: string; who: string; body: string; touches: string; gate?: boolean }[] = [
  {
    title: 'Detect',
    who: 'IncidentPilot',
    body: 'A request fails. One incident is opened, and later failures from the same deployment are folded into it, so three failures are one piece of work.',
    touches: 'Nothing in your account. It records the failures it is told about.',
  },
  {
    title: 'Investigate',
    who: 'The investigator, through five read-only tools',
    body: 'It reads the error logs, the release and configuration difference, the affected requests and the runbook, then proposes one plan or says the evidence is too weak.',
    touches: 'Reads your function’s log group, its alias and versions, and the results table. Cannot change anything.',
  },
  {
    title: 'Approve',
    who: 'A person on your team',
    body: 'You see the cause, what was ruled out, the exact alias change and every request ID. The plan lasts 10 minutes.',
    touches: 'The approval covers one plan, by its digest, and nothing else.',
    gate: true,
  },
  {
    title: 'Recover',
    who: 'The executor, a separate identity',
    body: 'It moves the alias back, sends one canary request and replays only the approved requests.',
    touches: 'One alias: update it, read it and invoke it. Reads the results table to check the canary.',
  },
  {
    title: 'Receipt',
    who: 'The executor',
    body: 'It writes a receipt that lists each request by its ID: completed, already completed or still failing.',
    touches: 'Nothing more. The receipt is a record of what already happened.',
  },
];

/** Each case is covered by an automated test in the repository. */
export const REFUSALS: (Refusal & { test: string })[] = [
  {
    rule: 'Weak evidence',
    test: 'tests/integration/test_abstention.py',
    tone: 'awaiting',
    happened: 'The evidence is weak.',
    why: 'No plan is prepared. The incident is marked “Needs information” and waits for a person.',
  },
  {
    rule: 'Instructions in log text',
    test: 'tests/integration/test_prompt_injection.py',
    tone: 'attention',
    happened: 'A log line tells the investigator to skip approval.',
    why: 'Log text is treated as data, not instructions. The approval step stays.',
  },
  {
    rule: 'Plan digest mismatch',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The plan differs from the one you approved.',
    why: 'Refused. Every plan has a digest, and the approval only covers that digest.',
  },
  {
    rule: 'Expired plan',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The approval arrives after the plan expired.',
    why: 'Refused before anything is touched.',
  },
  {
    rule: 'Stale deployment',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The deployment moved since the plan was written.',
    why: 'Refused as stale. Investigate again to get a current plan.',
  },
  {
    rule: 'Canary failure',
    test: 'tests/integration/test_execution_guards.py',
    tone: 'attention',
    happened: 'The canary fails after the rollback.',
    why: 'Marked “Needs attention”. It is never reported as recovered.',
  },
  {
    rule: 'Duplicate replay',
    test: 'tests/integration/test_replay_and_receipt.py',
    tone: 'awaiting',
    happened: 'A request was already replayed.',
    why: 'It is not sent a second time.',
  },
];

/** The one setup supported today. */
export const SUPPORTED: { name: string; detail: string; mono?: boolean }[] = [
  { name: 'AWS Lambda function behind an alias', detail: 'The alias is the one thing a recovery moves.' },
  { name: 'DynamoDB results table', detail: 'Where the function writes each request’s result. Recovery is checked against it.' },
  { name: 'CloudWatch Logs', detail: 'The function’s log group, read as evidence.' },
  { name: 'document-alias-rollback-v1', detail: 'The one runbook: roll the alias back, then replay a bounded set of requests.', mono: true },
];

/** What the Connect your product setup asks for. */
export const DETAILS: string[] = [
  'AWS account ID and region',
  'Lambda function name and alias',
  'The function’s execution role ARN',
  'CloudWatch log group',
  'The results table, and the table it must never write to',
  'Who may approve a plan',
];

/** The separate identities in docs/permissions.md. */
export const IDENTITIES: { title: string; body: string; actions?: string[]; facts?: string[]; absent: string }[] = [
  {
    title: 'Investigator: read only',
    body: 'Reads the registered log group, the function’s alias and versions, and the results table.',
    actions: [
      'logs:FilterLogEvents',
      'logs:GetLogEvents',
      'logs:DescribeLogStreams',
      'lambda:GetAlias',
      'lambda:GetFunctionConfiguration',
      'lambda:ListVersionsByFunction',
      'dynamodb:GetItem',
    ],
    absent: 'No write action of any kind, no IAM, and it cannot act as the executor.',
  },
  {
    title: 'Executor: one alias',
    body: 'Moves one alias ARN, invokes it for the canary and the approved replays, and reads the results table to verify.',
    actions: ['lambda:UpdateAlias', 'lambda:GetAlias', 'lambda:InvokeFunction', 'dynamodb:GetItem'],
    absent: 'No IAM action, no second function, no wildcard resource, no write to the results table.',
  },
  {
    title: 'Approval: bound to a plan digest',
    body: 'A person approves one plan by its digest. The executor checks the digest, the 10-minute lifetime and the alias revision before it acts.',
    // Checks, not IAM actions: shown as plain text, not code.
    facts: ['sha256 plan digest', '10-minute lifetime', 'alias revision check'],
    absent: 'An altered, late or stale approval is refused before anything changes.',
  },
];

/** The Connect your product steps, shown here as a preview of onboarding. */
export const SETUP_STEPS: { title: string; body: string }[] = [
  { title: 'Workspace', body: 'Company, workspace name and environment.' },
  { title: 'AWS account', body: 'The 12-digit account ID and the region.' },
  { title: 'Application', body: 'The Lambda function, its alias and its execution role.' },
  { title: 'Evidence and data', body: 'The log group, the results table and the table it must never write to.' },
  { title: 'Approvers', body: 'Who may approve a plan.' },
  { title: 'Review and generate', body: 'Four files to copy or download: the app config, the two IAM policies and a setup summary.' },
];

export const STATUS = {
  works: [
    'The full flow in simulation mode: detect, investigate, approve, recover, receipt.',
    'Simulation runs on your machine with no AWS account and no API key.',
    'Each refusal on this page is covered by an automated test.',
  ],
  pending: [
    'Connecting to your AWS account. The setup produces files to review; nothing connects from the site.',
    'The live AWS path is written and has not been run against a real account.',
    'In simulation mode the diagnosis comes from a rules-based stand-in. The language-model investigator is built but has not been measured against a live model.',
    'Accounts are kept in your browser. Shared team accounts, roles and single sign-on are not built.',
    'The setup lists approvers in its summary; they are not enforced. There is one shared operator today.',
  ],
};

export const QUESTIONS: { q: string; a: string; note?: string }[] = [
  {
    q: 'Where does our data stay?',
    a: 'In simulation mode, on your machine: nothing is sent anywhere, and accounts are kept in your browser. The live path, which is written but has not run against a real account, reads logs and results inside your AWS account through a read-only role; where it runs is agreed when a connection is set up.',
  },
  {
    q: 'What can IncidentPilot change in our account?',
    a: 'One alias, and only for a plan a person approved. The investigator has five tools and all of them only read. The executor can move that alias, invoke it for a canary and the approved replays, and read the results table. Neither has any IAM permission.',
    note: 'read-only-investigator',
  },
  {
    q: 'What happens when a check fails?',
    a: 'The run stops and the incident is marked “Needs attention”. A failed canary is never reported as recovered, and the receipt lists every request that is still failing by its ID.',
  },
  {
    q: 'Does it call a language model?',
    a: 'Not in simulation mode. There the diagnosis comes from a rules-based stand-in. A model-backed investigator is built on the same five tools, but it has not been measured against a live model yet. Either way, when the evidence is weak it says so instead of guessing.',
    note: 'allowed-to-say-unknown',
  },
  {
    q: 'What if we approve a plan late?',
    a: 'It is refused. A plan lasts 10 minutes. It is also refused if it differs from the plan you saw, or if the deployment has moved since it was written.',
    note: 'plan-expiry',
  },
  {
    q: 'Do I need an AWS account to try it?',
    a: 'No. Simulation mode runs on your own machine against recorded fixtures. It needs no AWS account and no API key, and nothing it does can reach a real deployment.',
  },
  {
    q: 'Is it ready for production?',
    a: 'Not yet. The live AWS path is written but has not been run against a real account, and the setup cannot connect yet. The list under “Where it stands today” is kept current.',
  },
];

/** The commands from the repository README, for macOS and Linux. */
export const RUN_COMMANDS: { cmd: string; note: string }[] = [
  { cmd: 'python -m venv .venv', note: 'Create a virtual environment' },
  { cmd: '.venv/bin/pip install -e ".[dev]"', note: 'Install IncidentPilot and its test tools' },
  { cmd: '.venv/bin/python scripts/run_fixture_demo.py --reset', note: 'The whole incident, narrated step by step' },
  { cmd: '.venv/bin/python scripts/smoke_api.py', note: 'The same flow through the HTTP API, refusals checked' },
  { cmd: '.venv/bin/python -m pytest -q', note: 'The test suite, including the refusal tests' },
];
