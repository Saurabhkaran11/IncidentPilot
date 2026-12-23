import { createHash } from 'node:crypto';

import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { APP_CONFIG_KEYS } from '../src/connect/generate';
import { CONNECT_DRAFT_PREFIX, SESSION_KEY } from '../src/storageKeys';
import { createAccount, hasHorizontalOverflow, stubApi } from './api-stub';

// The Task 5 fixture: a complete, valid set of answers.
const V = {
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
  approver: 'ops@example.com',
};

const main = (page: Page) => page.getByRole('main');
const steps = (page: Page) => page.getByRole('navigation', { name: 'Setup steps' });
const stepHeading = (page: Page, name: string) => main(page).getByRole('heading', { level: 2, name, exact: true });

async function cont(page: Page): Promise<void> {
  await main(page).getByRole('button', { name: 'Continue' }).click();
}

async function fillWorkspace(page: Page): Promise<void> {
  await page.getByLabel('Company name').fill(V.company);
  await page.getByLabel('Workspace name').fill(V.workspace);
  await page.getByRole('radio', { name: 'Production' }).check();
  await cont(page);
}

async function fillAccount(page: Page): Promise<void> {
  await page.getByLabel('AWS account ID').fill(V.accountId);
  await page.getByLabel('Region').selectOption(V.region);
  await cont(page);
}

async function fillApplication(page: Page): Promise<void> {
  await page.getByLabel('Display name').fill(V.label);
  // Stray spaces from a paste are kept while typing and trimmed in the output.
  await page.getByLabel('Lambda function name').fill(`  ${V.functionName} `);
  await expect(page.getByLabel('Alias name')).toHaveValue('live');
  await page.getByLabel('Execution role ARN').fill(V.roleArn);
  await cont(page);
}

async function fillEvidence(page: Page): Promise<void> {
  // The log group defaults from the function name.
  await expect(page.getByLabel('CloudWatch log group')).toHaveValue(V.logGroup);
  await page.getByLabel('DynamoDB results table').fill(V.resultsTable);
  await page.getByLabel('Table the function must never write to').fill(V.forbiddenTable);
  await cont(page);
}

async function fillApprovers(page: Page): Promise<void> {
  await page.getByLabel('Approver email', { exact: true }).fill(V.approver);
  await cont(page);
}

async function openWizard(page: Page): Promise<void> {
  await createAccount(page);
  await page.goto('/app/connect');
  await expect(main(page).getByRole('heading', { level: 1, name: 'Connect a product' })).toBeVisible();
}

function fileRegion(page: Page, name: string): Locator {
  return main(page).getByRole('region', { name, exact: true });
}

test.beforeEach(async ({ page }) => {
  await stubApi(page);
});

test.describe('connect a product wizard', () => {
  test('the wizard says what is supported and that it is a preview', async ({ page }) => {
    await openWizard(page);
    await expect(page.getByText(/AWS Lambda.*alias/i).first()).toBeVisible();
    await expect(page.getByText('Preview').first()).toBeVisible();
    await expect(main(page)).toContainText('document-alias-rollback-v1');
    await expect(main(page)).toContainText(/nothing (on|from) this page connects/i);
    // The six steps, named by their titles.
    await expect(steps(page).getByRole('button')).toHaveText([
      /Workspace/, /AWS account/, /Application/, /Evidence and data/, /Approvers/, /Review/,
    ]);
    await expect(steps(page).getByRole('button', { name: 'Workspace' })).toHaveAttribute('aria-current', 'step');
    await expect(page).toHaveTitle(/Connect a product/);
  });

  test('Continue shows field errors and stays on the step', async ({ page }) => {
    await openWizard(page);
    await cont(page);
    await expect(page.getByText('Enter a company name.')).toBeVisible();
    await expect(page.getByText('Enter a workspace name.')).toBeVisible();
    await expect(stepHeading(page, 'Workspace')).toBeVisible();
    // Focus moves to the first field with an error, which says so to assistive tech.
    const company = page.getByLabel('Company name');
    await expect(company).toBeFocused();
    await expect(company).toHaveAttribute('aria-invalid', 'true');
    await expect(company).toHaveAccessibleDescription('Enter a company name.');
    // The step list says this step has errors, in text, not only colour.
    await expect(steps(page).getByRole('button', { name: 'Workspace' })).toHaveAccessibleDescription(/needs fixing/i);
    // Only spaces still counts as empty; fixing it clears the error.
    await company.fill('   ');
    await cont(page);
    await expect(page.getByText('Enter a company name.')).toBeVisible();
    await company.fill('Acme');
    await expect(page.getByText('Enter a company name.')).toHaveCount(0);
  });

  test('a name with no letters or numbers is refused', async ({ page }) => {
    await openWizard(page);
    await page.getByLabel('Company name').fill('Acme');
    await page.getByLabel('Workspace name').fill('!!!');
    await cont(page);
    await expect(page.getByText('Use at least one letter or number.')).toBeVisible();
    await expect(stepHeading(page, 'Workspace')).toBeVisible();
  });

  test('a complete run generates four files and a fingerprint from the role ARN', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openWizard(page);
    for (const [title, fill] of [
      ['Workspace', fillWorkspace],
      ['AWS account', fillAccount],
      ['Application', fillApplication],
      ['Evidence and data', fillEvidence],
      ['Approvers', fillApprovers],
    ] as const) {
      await expect(stepHeading(page, title)).toBeVisible();
      await expect(main(page).getByText('Preview', { exact: true })).toBeVisible();
      await fill(page);
    }

    await expect(stepHeading(page, 'Review')).toBeVisible();
    await expect(stepHeading(page, 'Review')).toBeFocused();
    await expect(main(page).getByText('Preview', { exact: true })).toBeVisible();
    await expect(steps(page).getByRole('button', { name: 'Approvers' })).toHaveAccessibleDescription(/done/i);

    // Every value is read back.
    for (const value of [V.company, V.workspace, V.accountId, V.region, V.functionName, V.roleArn, V.resultsTable, V.forbiddenTable, V.approver]) {
      await expect(main(page).getByRole('region', { name: 'Summary' })).toContainText(value);
    }

    const names = ['orders-api.app.json', 'investigator-policy.json', 'executor-policy.json', 'orders-api.setup.md'];
    await expect(main(page).getByRole('button', { name: /^Download / })).toHaveCount(4);
    await expect(main(page).getByRole('button', { name: /^Copy / })).toHaveCount(4);
    for (const name of names) {
      await expect(main(page).getByRole('button', { name: `Download ${name}`, exact: true })).toBeVisible();
      await expect(main(page).getByRole('button', { name: `Copy ${name}`, exact: true })).toBeVisible();
    }

    const appJson = (await fileRegion(page, 'orders-api.app.json').locator('pre').textContent()) ?? '';
    const sha = createHash('sha256').update(V.roleArn).digest('hex');
    expect(appJson).toContain(sha);
    const config = JSON.parse(appJson) as Record<string, string>;
    expect(Object.keys(config)).toEqual(APP_CONFIG_KEYS);
    expect(config.processor_role_fingerprint).toBe(sha);
    expect(config.app_id).toBe('orders-api');
    expect(config.function_name).toBe(V.functionName);
    expect(config.log_group_name).toBe(V.logGroup);
    expect(appJson).toContain('\n  "app_id"');

    await expect(fileRegion(page, 'investigator-policy.json')).toContainText('Model access is not part of this policy. It is set up when a real connection is made.');
    await expect(fileRegion(page, 'investigator-policy.json').locator('pre')).not.toContainText(/bedrock/i);

    await expect(main(page)).toContainText(
      "Preview. IncidentPilot can't connect to your AWS account from this page yet. Review these files with your team.",
    );
    await expect(main(page).getByRole('button', { name: /connect|submit/i })).toHaveCount(0);

    // Download gives the file under its name.
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      main(page).getByRole('button', { name: 'Download orders-api.app.json' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('orders-api.app.json');

    // Copy puts the exact text on the clipboard and says so.
    await main(page).getByRole('button', { name: 'Copy executor-policy.json' }).click();
    await expect(fileRegion(page, 'executor-policy.json').getByRole('status')).toHaveText('Copied.');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toBe(await fileRegion(page, 'executor-policy.json').locator('pre').textContent());
  });

  test('when copying is blocked the page says how to copy instead', async ({ page }) => {
    await openWizard(page);
    await fillWorkspace(page);
    await fillAccount(page);
    await fillApplication(page);
    await fillEvidence(page);
    await fillApprovers(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('blocked')) },
      });
    });
    await main(page).getByRole('button', { name: 'Copy orders-api.setup.md' }).click();
    await expect(fileRegion(page, 'orders-api.setup.md').getByRole('status')).toContainText(/couldn.t copy/i);
  });

  test('a reload restores the draft on the same step', async ({ page }) => {
    await openWizard(page);
    await fillWorkspace(page);
    await fillAccount(page);
    await expect(stepHeading(page, 'Application')).toBeVisible();
    await page.reload();
    await expect(stepHeading(page, 'Application')).toBeVisible();
    await steps(page).getByRole('button', { name: 'Workspace' }).click();
    await expect(page.getByLabel('Company name')).toHaveValue(V.company);
    await expect(page.getByLabel('Workspace name')).toHaveValue(V.workspace);
    await steps(page).getByRole('button', { name: 'AWS account' }).click();
    await expect(page.getByLabel('AWS account ID')).toHaveValue(V.accountId);
    await expect(page.getByLabel('Region')).toHaveValue(V.region);

    // Clear draft starts again and forgets it across a reload.
    await main(page).getByRole('button', { name: 'Clear draft' }).click();
    await expect(stepHeading(page, 'Workspace')).toBeVisible();
    await expect(page.getByLabel('Company name')).toHaveValue('');
    await page.reload();
    await expect(stepHeading(page, 'Workspace')).toBeVisible();
    await expect(page.getByLabel('Company name')).toHaveValue('');
  });

  test('a corrupt saved draft opens an empty wizard', async ({ page }) => {
    await createAccount(page);
    await page.evaluate(
      ([prefix, sessionKey]) => localStorage.setItem(prefix + localStorage.getItem(sessionKey), '{not json'),
      [CONNECT_DRAFT_PREFIX, SESSION_KEY] as const,
    );
    await page.goto('/app/connect');
    await expect(stepHeading(page, 'Workspace')).toBeVisible();
    await expect(page.getByLabel('Company name')).toHaveValue('');
  });

  test('jumping to Review with an invalid earlier step opens that step', async ({ page }) => {
    await openWizard(page);
    await fillWorkspace(page);
    await fillAccount(page);
    await fillApplication(page);
    await expect(stepHeading(page, 'Evidence and data')).toBeVisible();
    await main(page).getByRole('button', { name: 'Back' }).click();
    await main(page).getByRole('button', { name: 'Back' }).click();
    await expect(stepHeading(page, 'AWS account')).toBeVisible();
    await page.getByLabel('AWS account ID').fill('');
    await steps(page).getByRole('button', { name: 'Review' }).click();
    await expect(stepHeading(page, 'AWS account')).toBeVisible();
    await expect(page.getByText('Enter the 12-digit AWS account ID.')).toBeVisible();
    await expect(page.getByLabel('AWS account ID')).toBeFocused();
    await expect(main(page).getByRole('button', { name: /^Download / })).toHaveCount(0);
  });

  test('jumping ahead from the step list fills in the log group before checking it', async ({ page }) => {
    await openWizard(page);
    await fillWorkspace(page);
    await fillAccount(page);
    await page.getByLabel('Display name').fill(V.label);
    await page.getByLabel('Lambda function name').fill(V.functionName);
    await page.getByLabel('Execution role ARN').fill(V.roleArn);
    // Straight to Review: Evidence still needs its tables, but not a log group.
    await steps(page).getByRole('button', { name: 'Review' }).click();
    await expect(stepHeading(page, 'Evidence and data')).toBeVisible();
    await expect(page.getByLabel('CloudWatch log group')).toHaveValue(V.logGroup);
    await expect(page.getByLabel('CloudWatch log group')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('DynamoDB results table')).toHaveAttribute('aria-invalid', 'true');
  });

  test('when the browser cannot generate the files the page says why', async ({ page }) => {
    // Sign up first: the password digest needs Web Crypto too.
    await createAccount(page);
    await page.addInitScript(() => {
      Object.defineProperty(Crypto.prototype, 'subtle', { configurable: true, get: () => undefined });
    });
    await page.goto('/app/connect');
    await expect(main(page).getByRole('heading', { level: 1, name: 'Connect a product' })).toBeVisible();
    await fillWorkspace(page);
    await fillAccount(page);
    await fillApplication(page);
    await fillEvidence(page);
    await fillApprovers(page);
    await expect(stepHeading(page, 'Review')).toBeVisible();
    await expect(main(page).getByRole('status').filter({ hasText: "Couldn't generate the files in this browser (it needs a secure https page)." })).toBeVisible();
    await expect(main(page).getByText('Generating the files…')).toHaveCount(0);
    await expect(main(page).getByRole('button', { name: /^Download / })).toHaveCount(0);
  });

  test('on a phone the step list works by keyboard without sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await openWizard(page);
    await fillWorkspace(page);
    await expect(stepHeading(page, 'AWS account')).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);

    await page.locator('#content').focus();
    const first = steps(page).getByRole('button', { name: 'Workspace' });
    for (let i = 0; i < 40 && !(await first.evaluate((n) => n === document.activeElement)); i += 1) {
      await page.keyboard.press('Tab');
    }
    await expect(first).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(stepHeading(page, 'Workspace')).toBeVisible();
    await expect(stepHeading(page, 'Workspace')).toBeFocused();
    await expect(first).toHaveAttribute('aria-current', 'step');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('Connect a product is in the sidebar', async ({ page }) => {
    await createAccount(page);
    const menu = page.getByRole('button', { name: 'Open navigation' });
    if (await menu.isVisible()) await menu.click();
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Connect a product' });
    await expect(link).toHaveAttribute('href', '/app/connect');
    await link.click();
    await expect(page).toHaveURL(/\/app\/connect$/);
    await expect(main(page).getByRole('heading', { level: 1, name: 'Connect a product' })).toBeVisible();
  });
});

test.describe('where sign-in leads', () => {
  async function signUp(page: Page): Promise<void> {
    await page.getByLabel('Full name').fill('Test Operator');
    await page.getByLabel('Work email').fill('operator@example.com');
    await page.getByLabel('Workspace name').fill('Platform Team');
    await page.getByLabel('Password', { exact: true }).fill('local-demo-pass-1');
    await page.getByRole('button', { name: 'Create account' }).click();
  }

  // Each case is its own sign-up (a PBKDF2 digest each); the full list of
  // hostile values is checked against safeNext in connect-module.spec.ts.
  test('sign-up with next=/app/connect lands on the wizard', async ({ page }) => {
    await page.goto('/signup?next=%2Fapp%2Fconnect');
    // Someone who already has an account keeps where they were heading.
    await expect(page.locator('#main').getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', '/signin?next=%2Fapp%2Fconnect');
    await signUp(page);
    await expect(page).toHaveURL(/\/app\/connect$/);
    await expect(main(page).getByRole('heading', { level: 1, name: 'Connect a product' })).toBeVisible();
  });

  test('sign-up with next=https://evil.example ignores it and opens Overview', async ({ page }) => {
    await page.goto(`/signup?next=${encodeURIComponent('https://evil.example')}`);
    await expect(page.locator('#main').getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute('href', '/signin');
    await signUp(page);
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/app$/);
  });

  test('the landing page main link leads through sign-up to the wizard', async ({ page }) => {
    await page.goto('/');
    await page.locator('#opening').getByRole('link', { name: 'Connect your product' }).click();
    await expect(page).toHaveURL(/\/signup\?next=%2Fapp%2Fconnect$/);
    await signUp(page);
    await expect(page).toHaveURL(/\/app\/connect$/);
    await expect(main(page).getByRole('heading', { level: 1, name: 'Connect a product' })).toBeVisible();
  });
});
