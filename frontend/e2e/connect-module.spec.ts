import { createHash } from 'node:crypto';

import { expect, test } from '@playwright/test';

import { emptyDraft, loadDraft, saveDraft } from '../src/connect/draft';
import {
  APP_CONFIG_KEYS,
  buildAppConfig,
  buildExecutorPolicy,
  buildInvestigatorPolicy,
  buildSetupSummary,
  generateFiles,
} from '../src/connect/generate';
import type { PolicyDocument } from '../src/connect/generate';
import type { ConnectDraft } from '../src/connect/types';
import { firstInvalidStep, normalise, slugify, validateStep } from '../src/connect/validate';
import { safeNext } from '../src/routeMatch';
import { CONNECT_DRAFT_PREFIX } from '../src/storageKeys';

const valid: ConnectDraft = {
  ...emptyDraft(),
  company: 'Acme',
  workspace: 'Acme Payments',
  accountId: '123456789012',
  region: 'eu-west-1',
  label: 'Orders API',
  functionName: 'orders-api',
  aliasName: 'live',
  roleArn: 'arn:aws:iam::123456789012:role/orders-api-exec',
  logGroup: '/aws/lambda/orders-api',
  resultsTable: 'orders-results',
  forbiddenTable: 'orders-quarantine',
  approvers: ['ops@example.com'],
};

test('a valid draft has no invalid step', () => expect(firstInvalidStep(valid)).toBeNull());

test('an empty draft is invalid from the first step', () => {
  expect(firstInvalidStep(emptyDraft())).toBe('workspace');
});

test('each rule reports its message', () => {
  expect(validateStep('account', { ...valid, accountId: '1234' }).accountId).toBe('Enter the 12-digit AWS account ID.');
  expect(validateStep('application', { ...valid, aliasName: '42' }).aliasName).toMatch(/not only numbers/);
  expect(validateStep('application', { ...valid, roleArn: 'arn:aws:iam::999999999999:role/x' }).roleArn).toContain('123456789012');
  expect(validateStep('evidence', { ...valid, forbiddenTable: 'orders-results' }).forbiddenTable).toMatch(/different table/);
  expect(validateStep('approvers', { ...valid, approvers: ['nope'] }).approvers).toBe('Enter a valid email address.');
  expect(validateStep('approvers', { ...valid, approvers: [''] }).approvers).toBe('Add at least one approver.');
  expect(validateStep('account', { ...valid, region: 'mars-1' }).region).toBe('Choose a region.');
});

test('values are trimmed; inner spaces in the account ID are still rejected', () => {
  const d = normalise({ ...valid, functionName: ' orders-api ', accountId: ' 1234 5678 9012 ', approvers: [' a@b.co ', '  '] });
  expect(d.functionName).toBe('orders-api');
  expect(d.approvers).toEqual(['a@b.co']);
  expect(validateStep('account', d).accountId).toBe('Enter the 12-digit AWS account ID.');
});

test('slugify lowercases, collapses and caps at 64', () => {
  expect(slugify('  Orders API!! v2 ')).toBe('orders-api-v2');
  expect(slugify('a'.repeat(100))).toHaveLength(64);
});

test('the app config has exactly the AppConfig keys and the role fingerprint', async () => {
  const cfg = await buildAppConfig(valid);
  expect(Object.keys(cfg)).toEqual(APP_CONFIG_KEYS);
  expect(cfg.app_id).toBe('orders-api');
  expect(cfg.workspace_id).toBe('acme-payments');
  expect(cfg.runbook_id).toBe('document-alias-rollback-v1');
  expect(cfg.processor_role_fingerprint).toBe(createHash('sha256').update(valid.roleArn).digest('hex'));
});

test('policies carry exactly the stack actions and no Bedrock', () => {
  const actions = (p: PolicyDocument) => p.Statement.flatMap((s) => s.Action).sort();
  expect(actions(buildInvestigatorPolicy(valid))).toEqual(['dynamodb:GetItem','lambda:GetAlias','lambda:GetFunctionConfiguration','lambda:ListVersionsByFunction','logs:DescribeLogStreams','logs:FilterLogEvents','logs:GetLogEvents']);
  expect(actions(buildExecutorPolicy(valid))).toEqual(['dynamodb:GetItem','lambda:GetAlias','lambda:InvokeFunction','lambda:UpdateAlias']);
  expect(buildExecutorPolicy(valid).Statement[0].Resource).toEqual(['arn:aws:lambda:eu-west-1:123456789012:function:orders-api:live']);
  expect(JSON.stringify(buildInvestigatorPolicy(valid))).not.toMatch(/bedrock/i);
});

test('generated files have the four names, pretty JSON, and an honest summary', async () => {
  const files = await generateFiles(valid);
  expect(files.map((f) => f.name)).toEqual(['orders-api.app.json', 'investigator-policy.json', 'executor-policy.json', 'orders-api.setup.md']);
  expect(files[0].contents).toContain('\n  "app_id": "orders-api"');
  const summary = buildSetupSummary(valid);
  expect(summary).toMatch(/cannot connect to your AWS account from the site yet/);
  expect(summary).toContain('ops@example.com');
  expect(summary).toMatch(/not enforced yet/);
  expect(summary).toContain('Acme');
  expect(files[0].contents).not.toContain('Acme');
  expect(files[0].contents).not.toContain('ops@example.com');
});

test('a corrupt, old or foreign draft loads as nothing', () => {
  const store = new Map<string, string>();
  const stub = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  (globalThis as Record<string, unknown>).localStorage = stub;
  try {
    localStorage.setItem(CONNECT_DRAFT_PREFIX + 'acc_1', '{not json');
    expect(loadDraft('acc_1')).toBeNull();
    localStorage.setItem(CONNECT_DRAFT_PREFIX + 'acc_1', JSON.stringify({ ...valid, version: 0 }));
    expect(loadDraft('acc_1')).toBeNull();
    localStorage.setItem(CONNECT_DRAFT_PREFIX + 'acc_1', JSON.stringify({ ...valid, region: 5 }));
    expect(loadDraft('acc_1')).toBeNull();
    saveDraft('acc_2', valid);
    expect(loadDraft('acc_1')).toBeNull();
    expect(loadDraft('acc_2')).toEqual(valid);
  } finally {
    delete (globalThis as Record<string, unknown>).localStorage;
  }
});

test('a display name or workspace with no letters or numbers is refused (it would slug to nothing)', () => {
  expect(slugify('!!!')).toBe('');
  expect(validateStep('workspace', { ...valid, workspace: '!!!' }).workspace).toBe('Use at least one letter or number.');
  expect(validateStep('application', { ...valid, label: '— —' }).label).toBe('Use at least one letter or number.');
  expect(validateStep('workspace', { ...valid, workspace: '' }).workspace).toBe('Enter a workspace name.');
  expect(validateStep('application', { ...valid, label: '' }).label).toBe('Enter a display name.');
  expect(firstInvalidStep({ ...valid, label: '!!!' })).toBe('application');
});

test.describe('safeNext: where sign-in may lead', () => {
  test('an in-app path is kept', () => {
    expect(safeNext('/app/connect')).toBe('/app/connect');
  });

  for (const next of [null, '', 'https://evil.example', '//evil.example/app/', '/app/\\evil', 'javascript:alert(1)', '/notes', '/app//evil.example', '/app/not-a-screen']) {
    test(`${JSON.stringify(next)} is ignored`, () => {
      expect(safeNext(next)).toBeNull();
    });
  }
});
