/**
 * TEST DOUBLE for the control API. Every `/v1/**` request a test makes is
 * answered here, so nothing in this folder talks to a real backend.
 */

import type { Page } from '@playwright/test';

export const AWAITING_ID = 'inc_awaiting0000000000';
export const RECOVERED_ID = 'inc_recovered000000000';

const CAPABILITIES = {
  schema_version: '1.0',
  mode: 'fixture',
  agent_mode: 'stub',
  features: { mcp_evidence: true, alias_rollback: true, bounded_replay: true, agentcore_runtime: false },
  applications: [{ app_id: 'document-demo', label: 'Document request processor' }],
};

export const INCIDENTS = [
  {
    incident_id: AWAITING_ID,
    app_id: 'document-demo',
    state: 'awaiting_approval',
    mode: 'fixture',
    failed_requests: 3,
    updated_at: '2026-12-21T18:55:03Z',
  },
  {
    incident_id: RECOVERED_ID,
    app_id: 'document-demo',
    state: 'recovered',
    mode: 'fixture',
    failed_requests: 3,
    updated_at: '2026-12-21T17:55:14Z',
  },
];

const PLAN_ID = 'plan_awaiting00000000';

// Detail for the waiting incident, so the approval drawer and the run log
// have something to show. The plan expires 8 minutes after the clock the
// dashboard tests pin (2026-12-22T09:00:00Z).
const AWAITING_DETAIL = {
  incident_id: AWAITING_ID,
  version: 7,
  app_id: 'document-demo',
  demo_run_id: 'run_awaiting0000',
  state: 'awaiting_approval',
  mode: 'fixture',
  impact: { failed_requests: 3, completed_requests: 0, first_failure_at: '2026-12-21T18:54:58Z', service: 'document-request-processor' },
  diagnosis: {
    assessment: 'supported',
    summary: 'Version 7 points at a table the processor cannot read; version 6 did not.',
    evidence_ids: [],
    unknowns: [],
    recommended_action: 'rollback_alias',
    hypotheses: [],
    agent_mode: 'stub',
    model_id: 'stub',
    tool_call_count: 5,
    duration_ms: 5,
  },
  active_plan_id: PLAN_ID,
  active_operation_id: null,
  latest_receipt_id: null,
  created_at: '2026-12-21T18:55:00Z',
  updated_at: '2026-12-21T18:55:03Z',
};

const AWAITING_EVENTS = {
  items: [
    { sequence: 1, event_id: 'evt_1', type: 'incident.detected', occurred_at: '2026-12-21T18:55:00Z', data: {} },
    { sequence: 2, event_id: 'evt_2', type: 'investigation.started', occurred_at: '2026-12-21T18:55:01Z', data: { agent_mode: 'stub' } },
    { sequence: 3, event_id: 'evt_3', type: 'investigation.completed', occurred_at: '2026-12-21T18:55:02Z', data: { tool_call_count: 5 } },
    { sequence: 4, event_id: 'evt_4', type: 'plan.created', occurred_at: '2026-12-21T18:55:03Z', data: { plan_id: PLAN_ID } },
  ],
  last_sequence: 4,
  has_more: false,
};

const AWAITING_PLAN = {
  plan: {
    schema_version: '1.0',
    plan_id: PLAN_ID,
    incident_id: AWAITING_ID,
    workspace_id: 'ws_local',
    app_id: 'document-demo',
    account_id: '000000000000',
    region: 'us-east-1',
    action: 'rollback_alias',
    function_name: 'document-processor',
    alias_name: 'live',
    from_version: '7',
    to_version: '6',
    expected_alias_revision_id: 'rev0000000000000',
    routing: 'none',
    good_version_fingerprint: 'fp00000000000000',
    verification_profile: 'document-result-v1',
    replay_requests: [
      { request_id: 'req_1', payload_sha256: 'a' },
      { request_id: 'req_2', payload_sha256: 'b' },
      { request_id: 'req_3', payload_sha256: 'c' },
    ],
    evidence_ids: [],
    policy_version: '1',
    expires_at: '2026-12-22T09:08:00Z',
    created_at: '2026-12-21T18:55:03Z',
  },
  plan_digest: 'sha256:0000000000000000',
  presentation: {
    confirmation: 'Move alias live from version 7 to version 6, then replay 3 requests.',
    action: 'rollback_alias',
    expires_at: '2026-12-22T09:08:00Z',
    affected_request_ids: ['req_1', 'req_2', 'req_3'],
  },
};

// A finished run: 16 seconds from first event to receipt, 8 of them waiting
// for the approval.
const RECOVERED_DETAIL = {
  ...AWAITING_DETAIL,
  incident_id: RECOVERED_ID,
  version: 10,
  demo_run_id: 'run_recovered000',
  state: 'recovered',
  active_plan_id: null,
  latest_receipt_id: 'receipt_recovered0000',
  created_at: '2026-12-21T17:54:58Z',
  updated_at: '2026-12-21T17:55:14Z',
};

const RECOVERED_EVENTS = {
  items: [
    { sequence: 1, event_id: 'evr_1', type: 'incident.detected', occurred_at: '2026-12-21T17:54:58Z', data: { failure_kind: 'processor_invocation_failed' } },
    { sequence: 2, event_id: 'evr_2', type: 'investigation.started', occurred_at: '2026-12-21T17:55:00Z', data: { agent_mode: 'stub' } },
    { sequence: 3, event_id: 'evr_3', type: 'investigation.completed', occurred_at: '2026-12-21T17:55:01Z', data: { assessment: 'supported', tool_call_count: 5, duration_ms: 4 } },
    { sequence: 4, event_id: 'evr_4', type: 'plan.created', occurred_at: '2026-12-21T17:55:02Z', data: { plan_id: 'plan_recovered00000', from_version: '7', to_version: '6', replay_request_count: 3 } },
    { sequence: 5, event_id: 'evr_5', type: 'execution.started', occurred_at: '2026-12-21T17:55:10Z', data: { plan_id: 'plan_recovered00000' } },
    { sequence: 6, event_id: 'evr_6', type: 'execution.reconciled', occurred_at: '2026-12-21T17:55:11Z', data: { applied_version: '6' } },
    { sequence: 7, event_id: 'evr_7', type: 'replay.started', occurred_at: '2026-12-21T17:55:12Z', data: { request_count: 3 } },
    { sequence: 8, event_id: 'evr_8', type: 'request.reconciled', occurred_at: '2026-12-21T17:55:13Z', data: { request_id: 'req_1', outcome: 'completed' } },
    { sequence: 9, event_id: 'evr_9', type: 'receipt.created', occurred_at: '2026-12-21T17:55:14Z', data: { receipt_id: 'receipt_recovered0000', outcome: 'recovered' } },
  ],
  last_sequence: 9,
  has_more: false,
};

const RECOVERED_RECEIPT = {
  schema_version: '1.0',
  receipt_id: 'receipt_recovered0000',
  incident_id: RECOVERED_ID,
  mode: 'fixture',
  outcome: 'recovered',
  plan_id: 'plan_recovered00000',
  approval_id: 'approval_recovered0',
  execution_id: 'exec_recovered00000',
  applied_version: '6',
  verification: [
    { check: 'alias_version', passed: true, observed_at: '2026-12-21T17:55:11Z', evidence_id: null, details: 'alias at version 6' },
    { check: 'canary_invocation', passed: true, observed_at: '2026-12-21T17:55:12Z', evidence_id: null, details: 'executed_version=6' },
  ],
  requests: [
    { request_id: 'req_1', outcome: 'completed', result_id: 'res_1', details: null },
    { request_id: 'req_2', outcome: 'completed', result_id: 'res_2', details: null },
  ],
  unresolved_request_ids: [],
  timing_ms: { investigation: 4 },
  usage: { model_id: 'stub-policy-v1', input_tokens: null, output_tokens: null, estimated_cost_usd: null },
  created_at: '2026-12-21T17:55:14Z',
};

const DETAILS: Record<string, unknown> = { [AWAITING_ID]: AWAITING_DETAIL, [RECOVERED_ID]: RECOVERED_DETAIL };
const EVENTS: Record<string, { items: unknown[]; last_sequence: number }> = {
  [AWAITING_ID]: AWAITING_EVENTS,
  [RECOVERED_ID]: RECOVERED_EVENTS,
};

export async function stubApi(page: Page, options: { incidents?: unknown[] } = {}): Promise<void> {
  const incidents = options.incidents ?? INCIDENTS;

  await page.route('**/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/v1/capabilities') return route.fulfill({ json: CAPABILITIES });
    if (pathname === '/v1/incidents') return route.fulfill({ json: { items: incidents, next_cursor: null } });
    const match = /^\/v1\/incidents\/([\w-]+)(\/events)?$/.exec(pathname);
    if (match && DETAILS[match[1]]) {
      if (!match[2]) return route.fulfill({ json: DETAILS[match[1]] });
      const after = Number(new URL(route.request().url()).searchParams.get('after_sequence') ?? 0);
      const log = EVENTS[match[1]];
      return route.fulfill({
        json: after >= log.last_sequence ? { items: [], last_sequence: after, has_more: false } : { ...log, has_more: false },
      });
    }
    if (pathname === `/v1/incidents/${RECOVERED_ID}/receipt`) return route.fulfill({ json: RECOVERED_RECEIPT });
    if (pathname === `/v1/incidents/${AWAITING_ID}/plans/${PLAN_ID}`) return route.fulfill({ json: AWAITING_PLAN });
    // Anything else answers the way the API does for an unknown record, so
    // the UI shows its own error state.
    return route.fulfill({
      status: 404,
      json: { error: { code: 'NOT_FOUND', message: 'incident not found', retryable: false, request_id: null } },
    });
  });
}

export async function createAccount(page: Page): Promise<void> {
  await page.goto('/signup');
  await page.getByLabel('Full name').fill('Test Operator');
  await page.getByLabel('Work email').fill('operator@example.com');
  await page.getByLabel('Workspace name').fill('Platform Team');
  await page.getByLabel('Password', { exact: true }).fill('local-demo-pass-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('heading', { name: 'Overview' }).waitFor();
}

export async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}
