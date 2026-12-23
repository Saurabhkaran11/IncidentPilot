import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

import { COLUMNS, columnOf } from '../src/components/overview/stageColumns';
import { CONNECT_DRAFT_PREFIX, CONNECT_PANEL_DISMISSED_PREFIX, SESSION_KEY } from '../src/storageKeys';
import type { IncidentState } from '../src/types';
import { AWAITING_ID, INCIDENTS, RECOVERED_ID, createAccount, hasHorizontalOverflow, stubApi } from './api-stub';

const ALL_STATES: IncidentState[] = [
  'detected',
  'investigating',
  'needs_information',
  'awaiting_approval',
  'rejected',
  'applying',
  'verifying',
  'replaying',
  'recovered',
  'service_restored_pending_requests',
  'needs_attention',
];

const board = (page: Page) => page.getByRole('region', { name: 'Incidents by stage' });
const column = (page: Page, key: string) => board(page).locator(`[data-column="${key}"]`);

/** The board has the list once it stops saying it is loading. */
async function boardLoaded(page: Page): Promise<void> {
  await expect(board(page)).toBeVisible();
  await expect(board(page)).not.toHaveAttribute('aria-busy', 'true');
}

test.beforeEach(async ({ page }) => {
  await stubApi(page);
});

test('every incident state belongs to exactly one column', () => {
  const all = COLUMNS.flatMap((c) => c.states);
  expect(new Set(all).size).toBe(11);
  expect(all.length).toBe(11);
  for (const state of ALL_STATES) {
    expect(all).toContain(state);
    expect(COLUMNS.find((c) => c.key === columnOf(state))?.states).toContain(state);
  }
  expect(COLUMNS.map((c) => [c.key, c.title])).toEqual([
    ['investigating', 'Investigating'],
    ['needs_information', 'Needs information'],
    ['awaiting', 'Awaiting approval'],
    ['recovering', 'Recovering'],
    ['recovered', 'Recovered'],
    ['attention', 'Needs attention'],
  ]);
});

test('column counts add up to the incident count and empty columns show 0', async ({ page }) => {
  await createAccount(page);
  await boardLoaded(page);
  const counts = await board(page).locator('[data-column-count]').allTextContents();
  expect(counts).toHaveLength(6);
  expect(counts.every((c) => /^\d+$/.test(c.trim()))).toBe(true);
  expect(counts.reduce((a, c) => a + Number(c), 0)).toBe(INCIDENTS.length);

  // An empty column says 0 and a short line, never blank.
  const investigating = column(page, 'investigating');
  await expect(investigating.locator('[data-column-count]')).toHaveText('0');
  await expect(investigating.locator('[data-column-empty]')).not.toBeEmpty();
  await expect(column(page, 'awaiting').locator('[data-column-count]')).toHaveText('1');
  await expect(column(page, 'recovered').locator('[data-column-count]')).toHaveText('1');
});

test('every state lands in its column and the totals still reconcile', async ({ page }) => {
  const incidents = ALL_STATES.map((state, i) => ({
    incident_id: `inc_state${String(i).padStart(13, '0')}`,
    app_id: 'document-demo',
    state,
    mode: 'fixture',
    failed_requests: i + 1,
    updated_at: '2026-12-21T18:00:00Z',
  }));
  await stubApi(page, { incidents });
  await createAccount(page);
  await boardLoaded(page);
  const expected: Record<string, number> = {
    investigating: 2,
    needs_information: 1,
    awaiting: 1,
    recovering: 3,
    recovered: 2,
    attention: 2,
  };
  for (const [key, count] of Object.entries(expected)) {
    await expect(column(page, key).locator('[data-column-count]')).toHaveText(String(count));
  }
  const counts = await board(page).locator('[data-column-count]').allTextContents();
  expect(counts.reduce((a, c) => a + Number(c), 0)).toBe(incidents.length);
});

test('Awaiting approval is widened and shows cause, next step and expiry', async ({ page, isMobile }) => {
  await page.clock.setFixedTime(new Date('2026-12-22T09:00:00Z'));
  await createAccount(page);
  await boardLoaded(page);
  const awaiting = column(page, 'awaiting');
  await expect(awaiting).toBeVisible();

  if (!isMobile) {
    const widths = await board(page)
      .locator('[data-column]')
      .evaluateAll((nodes) => nodes.map((node) => [node.getAttribute('data-column'), node.getBoundingClientRect().width] as const));
    const awaitingWidth = widths.find(([key]) => key === 'awaiting')![1];
    for (const [key, width] of widths) {
      if (key !== 'awaiting') expect(awaitingWidth).toBeGreaterThan(width * 1.5);
    }
  }

  // The card: the cause, the next step and the cost of waiting.
  const decision = awaiting.getByRole('region', { name: 'Waiting for your decision' });
  const card = decision.getByRole('article');
  await expect(card).toContainText('3 failed requests in document-demo');
  await expect(card).toContainText('document-request-processor');
  // The cause is the investigator's diagnosis summary, on its own row.
  await expect(card.getByRole('definition').filter({ hasText: 'Version 7 points at a table the processor cannot read; version 6 did not.' })).toBeVisible();
  await expect(card.getByRole('term').filter({ hasText: /^Cause$/ })).toBeVisible();
  await expect(card).toContainText('Expires in 8m 00s');
  await expect(card.getByRole('button', { name: 'Review plan' })).toBeVisible();
  await expect(card.getByRole('button', { name: `Copy ${AWAITING_ID}` })).toBeVisible();
});

test('a card that is loading and a card whose plan failed look different', async ({ page }) => {
  // The plan never answers: the card says it is loading and still shows the list fields.
  await page.route(`**/v1/incidents/${AWAITING_ID}/plans/**`, () => undefined);
  await createAccount(page);
  await boardLoaded(page);
  const card = column(page, 'awaiting').getByRole('article');
  await expect(card).toContainText('3 failed requests in document-demo');
  await expect(card.locator('[data-plan-state]')).toHaveAttribute('data-plan-state', 'loading');
  await expect(card).toContainText('Loading plan');
  await expect(card).not.toContainText('Plan unavailable');
});

test('a card whose plan cannot be fetched says so', async ({ page }) => {
  await page.route(`**/v1/incidents/${AWAITING_ID}/plans/**`, (route) =>
    route.fulfill({ status: 500, json: { error: { code: 'INTERNAL', message: 'plan store down', retryable: true, request_id: null } } }),
  );
  await createAccount(page);
  await boardLoaded(page);
  const card = column(page, 'awaiting').getByRole('article');
  await expect(card.locator('[data-plan-state]')).toHaveAttribute('data-plan-state', 'error');
  await expect(card).toContainText('Plan unavailable');
  await expect(card).toContainText('3 failed requests in document-demo');
  await expect(card).not.toContainText('Loading plan');
});

test('on a phone one stage shows with a switch and neighbouring counts', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The switch is the phone layout.');
  await createAccount(page);
  await boardLoaded(page);
  const stageSwitch = board(page).getByRole('group', { name: 'Choose a stage' });
  await expect(stageSwitch).toBeVisible();
  const buttons = stageSwitch.getByRole('button');
  await expect(buttons).toHaveCount(6);
  const names = ['Investigating 0', 'Needs information 0', 'Awaiting approval 1', 'Recovering 0', 'Recovered 1', 'Needs attention 0'];
  for (const name of names) await expect(stageSwitch.getByRole('button', { name, exact: true })).toBeVisible();

  // The bottleneck is shown first; the other stages are out of view.
  await expect(stageSwitch.getByRole('button', { name: 'Awaiting approval 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(column(page, 'awaiting')).toBeVisible();
  await expect(column(page, 'recovered')).toBeHidden();
  await expect(column(page, 'investigating')).toBeHidden();

  // Tapping a stage shows it instead.
  await stageSwitch.getByRole('button', { name: 'Recovered 1' }).click();
  await expect(stageSwitch.getByRole('button', { name: 'Recovered 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(stageSwitch.getByRole('button', { name: 'Awaiting approval 1' })).toHaveAttribute('aria-pressed', 'false');
  await expect(column(page, 'recovered')).toBeVisible();
  await expect(column(page, 'recovered').getByRole('link', { name: new RegExp(RECOVERED_ID) })).toBeVisible();
  await expect(column(page, 'awaiting')).toBeHidden();

  // The keyboard works too.
  const investigating = stageSwitch.getByRole('button', { name: 'Investigating 0' });
  await investigating.focus();
  await page.keyboard.press('Enter');
  await expect(investigating).toHaveAttribute('aria-pressed', 'true');
  await expect(column(page, 'investigating')).toBeVisible();
  await expect(column(page, 'investigating').locator('[data-column-empty]')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(stageSwitch.getByRole('button', { name: 'Needs information 0' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(stageSwitch.getByRole('button', { name: 'Needs information 0' })).toHaveAttribute('aria-pressed', 'true');
  await expect(investigating).toHaveAttribute('aria-pressed', 'false');
  await expect(column(page, 'needs_information')).toBeVisible();
  expect(await hasHorizontalOverflow(page)).toBe(false);

  await page.setViewportSize({ width: 320, height: 720 });
  await expect(stageSwitch).toBeVisible();
  expect(await hasHorizontalOverflow(page)).toBe(false);
});

test('on a desktop all six stages show side by side without a switch', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop layout.');
  await createAccount(page);
  await boardLoaded(page);
  await expect(board(page).getByRole('group', { name: 'Choose a stage' })).toBeHidden();
  for (const c of COLUMNS) await expect(column(page, c.key)).toBeVisible();
  await expect(column(page, 'recovered').getByRole('link', { name: new RegExp(RECOVERED_ID) })).toHaveAttribute(
    'href',
    `/app/incidents/${RECOVERED_ID}`,
  );
  expect(await hasHorizontalOverflow(page)).toBe(false);
});

test('the connect panel shows until review is reached, and can be dismissed', async ({ page }) => {
  await createAccount(page);
  const panel = page.getByRole('region', { name: 'Connect your first product' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Connect a product' })).toHaveAttribute('href', '/app/connect');
  // The panel sits above the board.
  await boardLoaded(page);
  expect((await panel.boundingBox())!.y).toBeLessThan((await board(page).boundingBox())!.y);

  await panel.getByRole('button', { name: 'Dismiss' }).click();
  await expect(panel).toHaveCount(0);
  const stored = await page.evaluate(
    ([prefix, sessionKey]) => localStorage.getItem(prefix + localStorage.getItem(sessionKey)),
    [CONNECT_PANEL_DISMISSED_PREFIX, SESSION_KEY] as const,
  );
  expect(stored).not.toBeNull();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await boardLoaded(page);
  await expect(panel).toHaveCount(0);
});

test('the connect panel is gone once the wizard has reached review', async ({ page }) => {
  await createAccount(page);
  await expect(page.getByRole('region', { name: 'Connect your first product' })).toBeVisible();

  // A draft that has not reached review keeps the panel.
  const draft = {
    version: 1,
    company: 'Acme',
    workspace: 'acme',
    environment: 'production',
    accountId: '123456789012',
    region: 'us-east-1',
    label: 'Docs',
    functionName: 'docs',
    aliasName: 'live',
    roleArn: 'arn:aws:iam::123456789012:role/docs',
    logGroup: '/aws/lambda/docs',
    resultsTable: 'results',
    forbiddenTable: 'other',
    approvers: ['a@example.com'],
    reachedReview: false,
  };
  const save = (value: typeof draft) =>
    page.evaluate(
      ([prefix, sessionKey, json]) => localStorage.setItem(prefix + localStorage.getItem(sessionKey), json),
      [CONNECT_DRAFT_PREFIX, SESSION_KEY, JSON.stringify(value)] as const,
    );
  await save(draft);
  await page.reload();
  await boardLoaded(page);
  await expect(page.getByRole('region', { name: 'Connect your first product' })).toBeVisible();

  await save({ ...draft, reachedReview: true });
  await page.reload();
  await boardLoaded(page);
  await expect(page.getByRole('region', { name: 'Connect your first product' })).toHaveCount(0);
});
