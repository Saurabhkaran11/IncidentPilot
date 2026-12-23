import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

import { AWAITING_ID, INCIDENTS, RECOVERED_ID, createAccount, hasHorizontalOverflow, stubApi } from './api-stub';

/** The sidebar is an off-canvas menu on phones; open it first there. */
async function goTo(page: Page, name: string | RegExp): Promise<void> {
  const menu = page.getByRole('button', { name: 'Open navigation' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
}

test.beforeEach(async ({ page }) => {
  await stubApi(page);
});

test.describe('accounts', () => {
  test('the app is behind sign-in', async ({ page }) => {
    await page.goto('/app');
    await expect(page).toHaveURL(/\/signin$/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  test('sign-up explains what is wrong with each field', async ({ page }) => {
    await page.goto('/signup');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Enter your name.')).toBeVisible();
    await expect(page.getByText('Enter your email address.')).toBeVisible();
    await expect(page.getByLabel('Full name')).toBeFocused();

    await page.getByLabel('Full name').fill('Test Operator');
    await page.getByLabel('Work email').fill('not-an-email');
    await page.getByLabel('Workspace name').fill('Platform Team');
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Enter an email address like name@company.com.')).toBeVisible();
    await expect(page.getByText('Use at least 10 characters.')).toBeVisible();
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('create an account, sign out, and sign back in', async ({ page }) => {
    await createAccount(page);
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { name: /Welcome, Test\./ })).toBeVisible();

    await page.getByRole('button', { name: 'Account menu for Test Operator' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/signin$/);

    await page.getByLabel('Work email').fill('operator@example.com');
    await page.getByLabel('Password', { exact: true }).fill('the-wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('That email and password do not match an account in this browser.')).toBeVisible();

    await page.getByLabel('Password', { exact: true }).fill('local-demo-pass-1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    // The welcome is for a brand-new account only.
    await expect(page.getByRole('heading', { name: /Welcome, Test\./ })).toHaveCount(0);
  });

  test('the same email cannot be registered twice', async ({ page }) => {
    await createAccount(page);
    await page.getByRole('button', { name: 'Account menu for Test Operator' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();

    await page.goto('/signup');
    await page.getByLabel('Full name').fill('Someone Else');
    await page.getByLabel('Work email').fill('Operator@Example.com');
    await page.getByLabel('Workspace name').fill('Other Team');
    await page.getByLabel('Password', { exact: true }).fill('another-long-pass');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText(/already exists in this browser/)).toBeVisible();
  });

  test('a link opened while signed out is honoured after sign-in', async ({ page }) => {
    await createAccount(page);
    await page.getByRole('button', { name: 'Account menu for Test Operator' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();

    // The address the workbench used before it moved under /app, as an old hash link.
    await page.goto(`/#/incidents/${AWAITING_ID}`);
    await expect(page).toHaveURL(/\/signin$/);
    await page.getByLabel('Work email').fill('operator@example.com');
    await page.getByLabel('Password', { exact: true }).fill('local-demo-pass-1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(new RegExp(`/incidents/${AWAITING_ID}$`));
    await expect(page.getByRole('navigation', { name: 'Incidents' })).toBeVisible();
  });
});

test.describe('dashboard', () => {
  // The stub incidents are dated Dec 21, 2026; pin the clock a day later so
  // "Last 30 days" means the same thing whenever the suite runs.
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-22T09:00:00Z'));
  });

  test('puts the waiting approval first and reviews it in a drawer', async ({ page }) => {
    await createAccount(page);

    const queue = page.getByRole('region', { name: 'Waiting for your decision' });
    await expect(queue.getByText('3 failed requests in document-demo')).toBeVisible();
    await expect(queue.getByText('Expires in 8m')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Recent pipeline runs' }).getByRole('table')).toContainText('Recovered');
    expect(await hasHorizontalOverflow(page)).toBe(false);

    await queue.getByRole('button', { name: 'Review plan' }).click();
    const drawer = page.getByRole('dialog', { name: 'Review recovery plan' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText('Checks around the change')).toBeVisible();
    await expect(drawer.getByRole('link', { name: /Open the full incident/ })).toHaveAttribute('href', `/app/incidents/${AWAITING_ID}`);

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(queue.getByRole('button', { name: 'Review plan' })).toBeFocused();
  });

  test('the pipeline stages filter the runs, and a run opens its log', async ({ page }) => {
    await createAccount(page);
    const runs = page.getByRole('region', { name: 'Recent pipeline runs' }).getByRole('table');
    await expect(runs.getByRole('row')).toHaveCount(3);

    const verified = page.getByRole('region', { name: 'Recovery pipeline' }).getByRole('button', { name: /Stage 6:/ });
    await verified.click();
    await expect(verified).toHaveAttribute('aria-pressed', 'true');
    await expect(runs.getByRole('row')).toHaveCount(2);
    await expect(runs).not.toContainText('Awaiting approval');

    await page.getByRole('button', { name: /clear filter/ }).click();
    await expect(runs.getByRole('row')).toHaveCount(3);

    const toggle = page.getByRole('button', { name: `Show execution log for ${AWAITING_ID}` });
    await toggle.click();
    await expect(page.getByRole('button', { name: `Hide execution log for ${AWAITING_ID}` })).toHaveAttribute('aria-expanded', 'true');
    await expect(runs.getByText('Recovery plan prepared')).toBeVisible();
    await expect(runs.getByText('run_awaiting0000')).toBeVisible();
  });

  test('performance shows recovery timings, the key numbers, the chart and a summary', async ({ page }) => {
    await createAccount(page);
    await goTo(page, 'Performance');

    const timings = page.getByRole('region', { name: 'Recovery timings' });
    await expect(timings).toContainText('16s');
    await expect(timings).toContainText('8s');
    const numbers = page.getByRole('region', { name: /Key numbers/ });
    await expect(numbers.getByRole('article', { name: 'Waiting for you' })).toContainText('1');
    await expect(numbers.getByRole('article', { name: 'Incidents' })).toContainText('2');
    await expect(numbers.getByRole('article', { name: 'Recovery rate' })).toContainText('100%');
    await expect(numbers.getByRole('article', { name: 'Failed requests' })).toContainText('6');
    await expect(page.getByRole('group', { name: 'By status' })).toContainText('2 in this period');

    await expect(page.getByRole('region', { name: 'Incidents over time' }).locator('.recharts-bar-rectangles path').first()).toBeVisible();
    const summary = page.getByRole('region', { name: /Summary/ });
    await expect(summary).toContainText('A recovery plan for document-demo has waited');
    await expect(summary.getByRole('link', { name: 'Review the waiting plan' })).toHaveAttribute('href', `/app/incidents/${AWAITING_ID}`);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('metric filters, sorting and export follow the chosen period', async ({ page }) => {
    await createAccount(page);
    await goTo(page, 'Performance');
    const table = page.getByRole('region', { name: 'Incidents', exact: true }).getByRole('table');
    await expect(table.getByRole('row')).toHaveCount(3);

    await page.getByRole('combobox', { name: 'Status' }).selectOption('recovered');
    await expect(table.getByRole('row')).toHaveCount(2);
    await expect(table).not.toContainText('Awaiting approval');
    await page.getByRole('combobox', { name: 'Status' }).selectOption('all');

    // Oldest first after one click on the header.
    const updated = table.getByRole('columnheader', { name: /Last updated/ });
    await expect(updated).toHaveAttribute('aria-sort', 'descending');
    await updated.getByRole('button').click();
    await expect(updated).toHaveAttribute('aria-sort', 'ascending');
    await expect(table.getByRole('row').nth(1)).toContainText('Recovered');

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('incidentpilot-last-30-days.csv');

    // Hourly buckets still hold both incidents, 14 hours before the pinned clock.
    await page.getByRole('combobox', { name: 'Date range' }).selectOption('24h');
    await expect(table.getByRole('row')).toHaveCount(3);
    // No incident was rejected, so the page says so instead of drawing nothing.
    await page.getByRole('combobox', { name: 'Status' }).selectOption('rejected');
    await expect(page.getByText('No incidents match these filters in this period. Try a longer date range.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
  });

  test('the environment pill opens the guardrails drawer', async ({ page }) => {
    await createAccount(page);
    await page.getByRole('button', { name: /Simulation/ }).click();
    const drawer = page.getByRole('dialog', { name: 'Environment & guardrails' });
    await expect(drawer).toContainText('Nothing here calls AWS.');
    await expect(drawer.getByRole('heading', { name: 'Guardrails', exact: true })).toBeVisible();
    await drawer.getByRole('button', { name: 'Close environment & guardrails' }).click();
    await expect(drawer).toBeHidden();
  });

  test('playbooks, integrations and settings each have a page', async ({ page }) => {
    await createAccount(page);
    for (const [name, text] of [
      ['Playbooks', 'Roll back a Lambda alias'],
      ['Integrations', 'MCP evidence server'],
      ['Settings', 'Role and permissions'],
    ]) {
      await goTo(page, name);
      await expect(page).toHaveTitle(`${name} | IncidentPilot`);
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      await expect(page.getByText(text).first()).toBeVisible();
      expect(await hasHorizontalOverflow(page)).toBe(false);
    }
  });

  test('the overview figures come from the incidents and their events', async ({ page }) => {
    await createAccount(page);
    const figures = page.getByRole('region', { name: 'Key figures' });
    await expect(figures.getByRole('button', { name: /Total incidents\s*2/ })).toBeVisible();
    await expect(figures).toContainText('16s');
    await expect(figures.getByRole('link', { name: /Plan success rate\s*100%/ })).toBeVisible();

    const feed = page.getByRole('region', { name: 'Live activity' });
    await expect(feed.getByText('Recovery plan prepared').first()).toBeVisible();
    // The newest five of the 13 events; the link counts them all.
    await expect(feed.getByRole('listitem')).toHaveCount(5);
    await expect(feed.getByRole('link', { name: 'All 13 events' })).toBeVisible();

    await figures.getByRole('button', { name: /Pending approvals/ }).click();
    await expect(page.getByRole('button', { name: /clear filter/ })).toContainText('Awaiting approval');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('the overview period narrows the history but never what is waiting', async ({ page }) => {
    // 18:30 the next evening: the waiting run was updated 23h35m earlier and the
    // recovered one 24h35m earlier, so "Last 24 hours" keeps exactly one of them.
    await page.clock.setFixedTime(new Date('2026-12-22T18:30:00Z'));
    await createAccount(page);

    const figures = page.getByRole('region', { name: 'Key figures' });
    const runs = page.getByRole('region', { name: 'Recent pipeline runs' }).getByRole('table');
    const feed = page.getByRole('region', { name: 'Live activity' });
    await expect(figures.getByRole('button', { name: /Total incidents\s*2/ })).toBeVisible();
    await expect(runs.getByRole('row')).toHaveCount(3);
    await expect(feed.getByRole('listitem')).toHaveCount(5);
    await expect(feed.getByRole('link', { name: 'All 13 events' })).toBeVisible();

    await page.getByLabel('Period').selectOption('24h');
    await expect(page.getByText(/Waiting approvals and the stage counts always show what is happening now/)).toBeVisible();
    await expect(figures.getByRole('button', { name: /Total incidents\s*1\b.*Updated in the last 24 hours/ })).toBeVisible();
    await expect(figures.getByRole('button', { name: /Resolved\s*0/ })).toBeVisible();
    await expect(runs.getByRole('row')).toHaveCount(2);
    await expect(runs).not.toContainText('Recovered');
    // Only the waiting run's four events are inside the period: all shown, so the link has no count.
    await expect(feed.getByRole('listitem')).toHaveCount(4);
    await expect(feed.getByRole('link', { name: 'All events' })).toBeVisible();

    // Waiting approvals are not history: still counted, still listed.
    await expect(figures.getByRole('button', { name: /Pending approvals\s*1/ })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Waiting for your decision' }).getByText('3 failed requests in document-demo')).toBeVisible();

    // A stage with nothing in the period says why, rather than "none right now".
    await page.getByRole('region', { name: 'Recovery pipeline' }).getByRole('button', { name: /Stage 6:/ }).click();
    await expect(page.getByText('No incidents at this stage were updated in the last 24 hours.')).toBeVisible();
    await page.getByRole('button', { name: /clear filter/ }).click();

    await page.getByLabel('Period').selectOption('all');
    await expect(runs.getByRole('row')).toHaveCount(3);
    await expect(figures.getByRole('button', { name: /Total incidents\s*2\s*All recorded/ })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('a pipeline opens stage by stage with its events', async ({ page }) => {
    await createAccount(page);
    await goTo(page, 'Pipelines');
    await expect(page).toHaveTitle('Pipelines | IncidentPilot');
    const graph = page.getByRole('region', { name: AWAITING_ID });
    // The stage that waits on a person opens first.
    await expect(graph.getByRole('heading', { name: 'Stage 5: Plan ready / approval' })).toBeVisible();
    await expect(graph.getByRole('link', { name: 'Review and decide in the workbench' })).toHaveAttribute('href', `/app/incidents/${AWAITING_ID}`);

    await graph.getByRole('button', { name: /Rules investigation/ }).click();
    await expect(graph.getByRole('button', { name: /Rules investigation/ })).toHaveAttribute('aria-expanded', 'true');
    await expect(graph.getByText('Investigation completed')).toBeVisible();
    await expect(graph).toContainText('Read-only: five MCP evidence tools');

    await page.goto(`/app/pipelines/${RECOVERED_ID}`);
    const done = page.getByRole('region', { name: RECOVERED_ID });
    await expect(done.getByRole('heading', { name: 'Stage 6: Verified recovery' })).toBeVisible();
    await expect(done).toContainText('recovered · receipt_recovered0000');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('agents show real counts from the event log', async ({ page }) => {
    await createAccount(page);
    await goTo(page, 'AI agents');
    await expect(page.getByRole('heading', { level: 1, name: 'AI agents' })).toBeVisible();
    await expect(page.getByText('no language model is called')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Learning' })).toHaveCount(0);
    const planning = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Planning' }) });
    await expect(planning).toContainText('Waiting on a person');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('execution history lists and filters every event', async ({ page }) => {
    await createAccount(page);
    await goTo(page, 'Execution history');
    await expect(page.getByText('13 of 13 events')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search events' }).fill('receipt');
    await expect(page.getByText('1 of 13 events')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search events' }).fill('');
    await page.getByRole('combobox', { name: 'Stage' }).selectOption('4');
    await expect(page.getByText('4 of 13 events')).toBeVisible();
  });

  test('the theme and sidebar choices stick', async ({ page }) => {
    await createAccount(page);
    const app = page.locator('.app');
    // Light is the default; Dark is the other theme.
    await expect(app).toHaveAttribute('data-theme', 'light');
    const themes = page.getByRole('group', { name: 'Theme' });
    await themes.getByRole('button', { name: /^Dark$/ }).click();
    await expect(app).toHaveAttribute('data-theme', 'dark');
    await expect(themes.getByRole('button', { name: /^Dark$/ })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('.app')).toHaveAttribute('data-theme', 'dark');

    if (await page.getByRole('button', { name: 'Collapse sidebar' }).isVisible()) {
      await page.getByRole('button', { name: 'Collapse sidebar' }).click();
      await expect(page.locator('.app')).toHaveAttribute('data-sidebar', 'collapsed');
      // Labels stay readable to assistive technology when collapsed.
      await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pipelines' })).toBeVisible();
      await page.keyboard.press('[');
      await expect(page.locator('.app')).toHaveAttribute('data-sidebar', 'open');
    }
  });

  test('search finds an incident and opens it', async ({ page }) => {
    await createAccount(page);
    await page.getByRole('button', { name: /Search incidents/ }).click();
    const search = page.getByRole('combobox', { name: 'Search pages and incidents' });
    await expect(search).toBeFocused();
    await search.fill('awaiting');
    await expect(page.getByRole('listbox', { name: 'Results' }).getByRole('option')).toHaveCount(1);
    await search.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/app/incidents/${AWAITING_ID}$`));
    // Wait for the incident screen, as a person would, before searching again.
    await expect(page.getByRole('navigation', { name: 'Incidents' })).toBeVisible();

    await page.keyboard.press('ControlOrMeta+k');
    await expect(search).toBeFocused();
    await search.press('Escape');
    await expect(search).toBeHidden();
  });

  test('moving between screens moves focus and the page title', async ({ page }) => {
    await stubApi(page);
    await createAccount(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeFocused();
    await expect(page).toHaveTitle('Overview | IncidentPilot');

    await goTo(page, /Incidents/);
    await expect(page).toHaveTitle('Incidents | IncidentPilot');
    await expect(page.getByRole('heading', { level: 1, name: 'Incidents' })).toBeFocused();
  });

  test('addresses are real paths: old hash links redirect, links stay in the page, back and forward work', async ({ page }) => {
    await stubApi(page);
    await createAccount(page);

    // An old bookmark from the hash-routing days opens the same screen at its path.
    await page.goto('/#/app/pipelines');
    await expect(page).toHaveURL(/\/app\/pipelines$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Pipelines' })).toBeVisible();

    // A link changes screens without reloading the page.
    await page.evaluate(() => {
      (window as unknown as { __sameDocument?: boolean }).__sameDocument = true;
    });
    await goTo(page, /Incidents/);
    await expect(page).toHaveURL(/\/app\/incidents$/);
    expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);

    await page.goBack();
    await expect(page).toHaveURL(/\/app\/pipelines$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Pipelines' })).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(/\/app\/incidents$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Incidents' })).toBeVisible();

    // A reload keeps the screen, since the address is a real path.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Incidents' })).toBeVisible();
  });

  test('the demo walkthrough keeps its place between screens', async ({ page }) => {
    await stubApi(page, { incidents: [] });
    await page.route('**/v1/demo/runs', (route) =>
      route.fulfill({ status: 201, json: { demo_run_id: 'run_test000000', app_id: 'document-demo' } }),
    );
    await createAccount(page);

    await page.getByRole('button', { name: 'Create run', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Pipeline runner' })).toContainText('run_test000000');
    // Sending before the fault is in would succeed quietly, so it waits for step 2.
    await expect(page.getByRole('button', { name: 'Send 3 requests' })).toBeDisabled();
    await page.getByRole('region', { name: 'Pipeline runner' }).getByRole('checkbox', { name: /I ran this command/ }).check();
    await expect(page.getByRole('button', { name: 'Send 3 requests' })).toBeEnabled();

    await goTo(page, /Incidents/);
    await expect(page).toHaveTitle('Incidents | IncidentPilot');
    await expect(page.getByText('run_test000000').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create demo run' })).toHaveCount(0);
  });

  test('with no incidents it offers the first run', async ({ page }) => {
    await page.unroute('**/v1/**');
    await stubApi(page, { incidents: [] });
    await createAccount(page);

    await expect(page.getByRole('heading', { name: 'Run your first incident' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create run', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Waiting for your decision' })).toContainText('Nothing is waiting on you.');
    await expect(page.getByRole('button', { name: 'Send 3 requests' })).toBeDisabled();
  });

  test('a reload keeps the demo run, its keys and the step 2 confirmation', async ({ page }) => {
    await stubApi(page, { incidents: [] });
    await page.route('**/v1/demo/runs', (route) =>
      route.fulfill({ status: 201, json: { demo_run_id: 'run_test000000', app_id: 'document-demo' } }),
    );
    await createAccount(page);
    const runner = page.getByRole('region', { name: 'Pipeline runner' });
    await runner.getByRole('button', { name: 'Create run', exact: true }).click();
    await runner.getByRole('checkbox', { name: /I ran this command/ }).check();
    await expect(runner.locator('code.command')).toHaveText(/scripts\/inject_fault\.py$/);

    await page.reload();
    await expect(runner).toContainText('run_test000000');
    await expect(runner.getByRole('checkbox', { name: /I ran this command/ })).toBeChecked();
    await expect(page.getByRole('button', { name: 'Send 3 requests' })).toBeEnabled();
  });

  test('an approval card counts from the plan and offers reject and evidence', async ({ page }) => {
    await createAccount(page);
    const queue = page.getByRole('region', { name: 'Waiting for your decision' });
    // The plan was created at 18:55:03 the day before the pinned clock.
    await expect(queue.getByText('Waiting 14h 4m')).toBeVisible();
    await expect(queue.getByRole('link', { name: 'Evidence' })).toHaveAttribute('href', `/app/incidents/${AWAITING_ID}`);

    let decided: unknown = null;
    await page.route(`**/v1/incidents/${AWAITING_ID}/decisions`, async (route) => {
      decided = route.request().postDataJSON();
      await route.fulfill({ status: 202, json: { operation_id: 'op_1', status: 'accepted' } });
    });
    await queue.getByRole('button', { name: 'Reject', exact: true }).click();
    await queue.getByRole('button', { name: 'Keep plan' }).click();
    expect(decided).toBeNull();
    await queue.getByRole('button', { name: 'Reject', exact: true }).click();
    await queue.getByRole('button', { name: 'Confirm reject' }).click();
    await expect.poll(() => decided).toMatchObject({ decision: 'reject', plan_digest: 'sha256:0000000000000000', expected_incident_version: 7 });
  });

  test('an expired plan offers re-investigate on the card', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-22T09:20:00Z'));
    await createAccount(page);
    const queue = page.getByRole('region', { name: 'Waiting for your decision' });
    await expect(queue.getByText('Plan expired. Re-investigate to continue.')).toBeVisible();
    await expect(queue.getByRole('button', { name: 'Review plan' })).toHaveCount(0);

    let started = false;
    await page.route(`**/v1/incidents/${AWAITING_ID}/investigations`, async (route) => {
      started = true;
      await route.fulfill({ status: 202, json: { operation_id: 'op_2', status: 'accepted' } });
    });
    await queue.getByRole('button', { name: 'Re-investigate' }).click();
    await expect.poll(() => started).toBe(true);
  });

  test('the runs table says how many runs there are and sorts by column', async ({ page }) => {
    const many = Array.from({ length: 14 }, (_, i) => ({
      incident_id: `inc_many${String(i).padStart(14, '0')}`,
      app_id: i % 2 ? 'document-demo' : 'billing-demo',
      state: 'recovered',
      mode: 'fixture',
      failed_requests: i + 1,
      updated_at: `2026-12-21T1${Math.floor(i / 6)}:${String((i % 6) * 10).padStart(2, '0')}:00Z`,
    }));
    await page.unroute('**/v1/**');
    await stubApi(page, { incidents: many });
    await createAccount(page);

    const card = page.getByRole('region', { name: 'Recent pipeline runs' });
    const rows = card.getByRole('table').locator('tbody tr');
    await expect(card.getByText('Showing 12 of 14 runs')).toBeVisible();
    await expect(rows).toHaveCount(12);
    await card.getByRole('button', { name: 'Show all 14' }).click();
    await expect(rows).toHaveCount(14);

    const failed = card.getByRole('columnheader', { name: /Failed requests/ });
    await failed.getByRole('button').click();
    await expect(failed).toHaveAttribute('aria-sort', 'descending');
    await expect(rows.first().locator('td.num').first()).toHaveText('14');
    await failed.getByRole('button').click();
    await expect(failed).toHaveAttribute('aria-sort', 'ascending');
    await expect(rows.first().locator('td.num').first()).toHaveText('1');
    // These logs do not exist in the stub, so the duration says so instead of waiting forever.
    await expect(rows.first().locator('td.num').nth(1)).toHaveText('—');
  });

  // Zero and some: the same checks with nothing recorded, with nothing waiting, and with both.
  for (const [name, incidents] of [
    ['no incidents', []],
    ['nothing waiting', INCIDENTS.filter((item) => item.state !== 'awaiting_approval')],
    ['a plan waiting', INCIDENTS],
  ] as const) {
    test(`the overview leaves no gaps or overlaps with ${name}`, async ({ page }, testInfo) => {
      await page.unroute('**/v1/**');
      await stubApi(page, { incidents: [...incidents] });
      await createAccount(page);
      await expect(page.getByRole('region', { name: 'Waiting for your decision' })).toBeVisible();
      if (incidents.length) await expect(page.getByRole('region', { name: 'Recent pipeline runs' }).getByRole('table')).toBeVisible();
      // Rows slide into place (layout animation) when the row above changes height; measure once they have settled.
      await expect
        .poll(() => page.evaluate(() => [...document.querySelectorAll('.ov .ov-row')].every((row) => getComputedStyle(row).transform === 'none')))
        .toBe(true);

      const layout = await page.evaluate(() => {
        const cells = [...document.querySelectorAll('.ov .ov-row > *')];
        const boxes = cells.map((el) => el.getBoundingClientRect());
        const name = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`;
        const overlaps = boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .map((b, j) => [b, i + 1 + j] as const)
            .filter(([b]) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
            .map(([b, k]) => `${name(cells[i])} ${Math.round(a.top)}-${Math.round(a.bottom)} / ${name(cells[k])} ${Math.round(b.top)}-${Math.round(b.bottom)} t=${getComputedStyle(cells[k]).transform}`),
        );
        // Cards beside each other share a height, so no empty band opens under one.
        const bands = [...document.querySelectorAll('.ov .ov-row')].map((row) => {
          const [a, b] = [...row.children].map((el) => el.getBoundingClientRect());
          return a && b && Math.abs(a.top - b.top) < 1 ? Math.round(Math.abs(a.height - b.height)) : 0;
        });
        const scroller = document.querySelector('.ov .runs .table-scroll');
        const action = document.querySelector('.ov [data-row="approvals"]');
        return {
          overlaps,
          widestBand: Math.max(0, ...bands),
          tableHidden: scroller ? scroller.scrollWidth - scroller.clientWidth : 0,
          quiet: action?.hasAttribute('data-quiet') ?? false,
          // How far down the Awaiting approval column its content reaches. The
          // column itself stretches to its row, so measure to its last child.
          awaitingContent: (() => {
            const column = document.querySelector('.ov [data-column="awaiting"]');
            const last = column?.lastElementChild;
            if (!column || !last) return null;
            return Math.round(last.getBoundingClientRect().bottom - column.getBoundingClientRect().top);
          })(),
        };
      });
      expect(layout.overlaps).toEqual([]);
      expect(layout.widestBand).toBeLessThanOrEqual(2);
      if (testInfo.project.name === 'desktop') expect(layout.tableHidden).toBeLessThanOrEqual(1);
      // With nothing waiting the Awaiting approval column holds only its title and one line.
      expect(layout.quiet).toBe(name !== 'a plan waiting');
      expect(layout.awaitingContent).not.toBeNull();
      if (name !== 'a plan waiting') expect(layout.awaitingContent).toBeLessThan(120);
      else expect(layout.awaitingContent).toBeGreaterThan(200);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  }

  test('the pipeline follows the latest run and explains each stage from its events', async ({ page }) => {
    await createAccount(page);
    const pipeline = page.getByRole('region', { name: 'Recovery pipeline' });

    // The latest incident is the waiting one: four of six stages done, at stage 5.
    const bar = pipeline.getByRole('progressbar', { name: 'Latest run progress' });
    await expect(bar).toHaveAttribute('aria-valuetext', '4 of 6 stages done');
    await expect(pipeline).toContainText(`Latest run ${AWAITING_ID}: at stage 5, Plan ready / approval`);
    await expect(pipeline.getByText('Latest run waiting for a decision here')).toBeVisible();

    // Stage 4 shows what the investigation recorded.
    await pipeline.getByRole('button', { name: /Stage 4:/ }).click();
    const detail = page.getByRole('region', { name: 'Stage 4: Rules investigation' });
    await expect(detail).toBeVisible();
    await expect(detail.getByText('Evidence tool calls')).toBeVisible();
    await expect(detail.getByRole('list', { name: /Events of the latest run at stage 4/ }).getByRole('listitem')).toHaveCount(2);
    await expect(detail).toContainText('Depends on');
    await expect(detail).toContainText('Stage 3: Request burst (3×)');

    // Stage 5 offers the existing review drawer, nothing more.
    await pipeline.getByRole('button', { name: /Stage 5:/ }).click();
    const plan = page.getByRole('region', { name: 'Stage 5: Plan ready / approval' });
    await expect(plan.getByText('Not yet')).toBeVisible();
    await plan.getByRole('button', { name: 'Review plan' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    // Stage 6 has not been reached by the latest run; it says so.
    await pipeline.getByRole('button', { name: /Stage 6:/ }).click();
    await expect(page.getByRole('region', { name: 'Stage 6: Verified recovery' })).toContainText('The latest run has no events at this stage yet.');

    // Stages 1-3 open their details too, and arrow keys move between stages.
    const first = pipeline.getByRole('button', { name: /Stage 1, Create run/ });
    await first.click();
    await expect(page.getByRole('region', { name: 'Stage 1: Create run' })).toContainText('The API records nothing until requests fail');
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(pipeline.getByRole('button', { name: /Stage 2, Fault injection/ })).toBeFocused();
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('the key figures are real, explain themselves and open filtered views', async ({ page }) => {
    await createAccount(page);
    const figures = page.getByRole('region', { name: 'Key figures' });
    // Four figures lead (total, pending, recovery time, success rate); the rest wait behind System notes.
    await expect(figures.getByRole('listitem')).toHaveCount(4);
    await expect(figures.getByText(/Engineering hours saved/)).toBeHidden();

    // Figures the product does not measure say so; they never show a number.
    await figures.getByText('System notes').click();
    const notes = figures.getByRole('list', { name: 'System notes' });
    await expect(notes.getByRole('listitem')).toHaveCount(3);
    await expect(notes.getByText('Not measured')).toHaveCount(2);
    await expect(notes.getByText(/Engineering hours saved/)).toBeVisible();
    await expect(notes.getByRole('link', { name: /Integration health\s*Not measured/ })).toHaveAttribute('href', '/app/integrations');
    await figures.getByText('System notes').click();

    // Each card carries its definition as its description.
    await expect(figures.getByRole('link', { name: /Mean time to recovery/ })).toHaveAccessibleDescription(/first event to its recovery receipt/);
    await expect(figures.getByRole('link', { name: /Mean time to recovery\s*16s/ })).toHaveAttribute('href', '/app/performance');

    // The definition shows on keyboard focus and Escape dismisses it without moving focus.
    const total = figures.getByRole('button', { name: /Total incidents/ });
    await total.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await page.mouse.move(0, 0);
    const tip = page.locator(`[id="${await total.getAttribute('aria-describedby')}"]`);
    await expect(tip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await expect(total).toBeFocused();

    // A card filters the runs below; selecting it again clears the filter.
    const runs = page.getByRole('region', { name: 'Recent pipeline runs' }).getByRole('table');
    const resolved = figures.getByRole('button', { name: /Resolved\s*1/ });
    await resolved.click();
    await expect(resolved).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /clear filter/ })).toContainText('Resolved');
    await expect(runs.getByRole('row')).toHaveCount(2);
    await resolved.click();
    await expect(resolved).toHaveAttribute('aria-pressed', 'false');
    await expect(runs.getByRole('row')).toHaveCount(3);

    // All time has nothing earlier to compare with; a period does.
    await expect(figures).not.toContainText('previous');
    await page.getByLabel('Period').selectOption('30d');
    await expect(figures).toContainText('Nothing to compare in the previous 30 days');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('incidents put the waiting plan first, with its checks and a way to decide', async ({ page }) => {
    await createAccount(page);
    await page.goto(`/app/incidents/${AWAITING_ID}`);
    const nav = page.getByRole('navigation', { name: 'Incidents' });

    const queue = nav.getByRole('region', { name: /Awaiting your decision/ });
    const row = queue.getByRole('button', { name: /document-demo/ });
    await expect(row).toHaveAttribute('aria-current', 'true');
    await expect(row.locator('.alias-diff')).toContainText('alias live');
    await expect(row.locator('.alias-diff')).toContainText('v6');
    await expect(row).toContainText('Expires in 8m');
    // The recovered run is listed apart from what is waiting.
    const others = nav.getByRole('region', { name: 'Other incidents' });
    await expect(others).toContainText('Recovered');
    await expect(others.getByText(AWAITING_ID)).toHaveCount(0);

    const bar = page.getByRole('region', { name: 'Decision needed' });
    const checks = bar.getByRole('list', { name: 'Plan checks' });
    await expect(checks).toContainText('Expires in 8m');
    // The fingerprint is shortened on screen; the full digest is in its title.
    await expect(checks.locator('code[title="sha256:0000000000000000"]')).toHaveText('sha256:00000…');
    await expect(checks).toContainText('incident version 7');

    await bar.getByRole('button', { name: 'Review plan' }).click();
    await expect(page.locator('#decision-heading')).toBeFocused();
    await bar.getByRole('button', { name: 'View evidence' }).click();
    await expect(page.locator('#evidence-heading')).toBeFocused();

    // Nothing has been started, so the practice run stays folded away.
    const practice = nav.locator('details.practice');
    await expect(practice).toContainText('Not started');
    await expect(practice).not.toHaveAttribute('open', '');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('with no incident open, a status filter narrows the list and the incident table', async ({ page }) => {
    await createAccount(page);
    await page.goto('/app/incidents');
    const nav = page.getByRole('navigation', { name: 'Incidents' });
    const table = page.getByRole('region', { name: 'Incident table' });
    const pills = nav.getByRole('group', { name: 'Filter incidents by status' });

    // Every incident the API returned, newest first, with real counts on the pills.
    await expect(table.locator('tbody tr')).toHaveCount(2);
    await expect(table.locator('tbody tr').first()).toContainText('Awaiting approval');
    await expect(pills.getByRole('button', { name: 'All 2' })).toHaveAttribute('aria-pressed', 'true');

    // Recovered only: the queue steps aside and the table follows.
    await pills.getByRole('button', { name: 'Recovered 1' }).click();
    await expect(nav.getByRole('region', { name: /Awaiting your decision/ })).toHaveCount(0);
    await expect(nav.getByRole('region', { name: 'Recovered' })).toBeVisible();
    await expect(table.locator('tbody tr')).toHaveCount(1);
    await expect(table).toContainText('1 of 2 incidents: recovered');

    // Awaiting approval only: just the queue.
    await pills.getByRole('button', { name: 'Awaiting approval 1' }).click();
    await expect(nav.getByRole('region', { name: /Awaiting your decision/ })).toBeVisible();
    await expect(nav.locator('.all-incidents')).toHaveCount(0);

    await table.getByRole('button', { name: 'Show all' }).click();
    await expect(table.locator('tbody tr')).toHaveCount(2);

    // Columns sort, and the id is shortened with a copy button beside it.
    const failed = table.getByRole('columnheader', { name: 'Failed requests' });
    await failed.getByRole('button').click();
    await expect(failed).toHaveAttribute('aria-sort', 'descending');
    await expect(table.getByRole('button', { name: `Copy ${RECOVERED_ID}` })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);

    await table.getByRole('link', { name: `Open incident ${AWAITING_ID}` }).click();
    await expect(page).toHaveURL(new RegExp(`/app/incidents/${AWAITING_ID}$`));
    await expect(page.getByRole('region', { name: 'Decision needed' })).toBeVisible();
  });

  test('an expired plan says so on the incident and in the queue', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-22T09:20:00Z'));
    await createAccount(page);
    await page.goto(`/app/incidents/${AWAITING_ID}`);
    const bar = page.getByRole('region', { name: 'Plan expired' });
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Review plan' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Decision needed' })).toHaveCount(0);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('the overview leads with what needs a decision and folds the lab away', async ({ page }) => {
    await createAccount(page);
    // The waiting plan comes before the figures, the pipeline and the history.
    const order = await page.evaluate(() =>
      [...document.querySelectorAll('.ov .ov-row')].map((row) => row.querySelector('section, details')?.className ?? ''),
    );
    expect(order[0]).toContain('approvals');
    const banner = page.getByRole('region', { name: 'Waiting for your decision' });
    await expect(banner.getByRole('button', { name: `Copy ${AWAITING_ID}` })).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Review plan' })).toBeVisible();

    // With incidents recorded, the practice runner is one closed line.
    const lab = page.locator('details.lab');
    await expect(lab).toContainText('Lab runner');
    await expect(lab).toContainText('Not started');
    await expect(page.getByRole('region', { name: 'Pipeline runner' })).toBeHidden();

    // Going to a runner step from the pipeline opens it.
    const pipeline = page.getByRole('region', { name: 'Recovery pipeline' });
    await pipeline.getByRole('button', { name: /^Stage 1, Create run/ }).click();
    await pipeline.getByRole('button', { name: 'Go to step 1 in the runner' }).click();
    await expect(page.getByRole('region', { name: 'Pipeline runner' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create run', exact: true })).toBeVisible();

    // The activity panel shows the newest five; the rest are one link away.
    const feed = page.getByRole('region', { name: 'Live activity' });
    await expect(feed.getByRole('listitem')).toHaveCount(5);
    await expect(feed.getByRole('link', { name: 'All 13 events' })).toHaveAttribute('href', '/app/history');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('the overview shows the decision first, then the four named figures', async ({ page }) => {
    await createAccount(page);
    const decision = page.getByRole('region', { name: 'Waiting for your decision' });
    const figures = page.getByRole('region', { name: 'Key figures' });
    await expect(decision).toBeVisible();
    await expect(figures).toBeVisible();
    const above = (await decision.boundingBox())!.y < (await figures.boundingBox())!.y;
    expect(above).toBe(true);
    for (const name of ['Total incidents', 'Pending approvals', 'Mean time to recovery', 'Plan success rate']) {
      await expect(figures.getByText(name, { exact: true })).toBeVisible();
    }
  });

  test('the receipt page lists requests and checks in a table with monospace ids', async ({ page }) => {
    await createAccount(page);
    await page.goto(`/app/incidents/${RECOVERED_ID}/receipt`);
    const table = page.getByRole('region', { name: 'Per-request outcomes' }).getByRole('table');
    await expect(table).toBeVisible();
    await expect(table.getByRole('row')).toHaveCount(3);
    const family = await table.locator('tbody td').first().evaluate((node) => getComputedStyle(node).fontFamily);
    expect(family.toLowerCase()).toMatch(/mono|menlo|consolas/);
    expect(await table.evaluate((node) => getComputedStyle(node).tableLayout)).toBe('fixed');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });
  test('the receipt page is its own route: title, h1 focus, and deep links after sign-in', async ({ page }) => {
    await createAccount(page);
    await page.getByRole('button', { name: 'Account menu for Test Operator' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/signin$/);

    // A receipt link opened while signed out comes back to the receipt after sign-in.
    await page.goto(`/app/incidents/${RECOVERED_ID}/receipt`);
    await expect(page).toHaveURL(/\/signin$/);
    await page.getByLabel('Work email').fill('operator@example.com');
    await page.getByLabel('Password', { exact: true }).fill('local-demo-pass-1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/incidents/${RECOVERED_ID}/receipt$`));
    await expect(page).toHaveTitle('Receipt | IncidentPilot');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toContainText('Receipt');
    await expect(h1).toBeFocused();
    // Under the h1 the receipt's own heading is an h2, not an h3.
    await expect(page.getByRole('heading', { level: 2, name: 'Recovery receipt' })).toBeVisible();
  });

  test('incident detail headings step down one level at a time under the h1', async ({ page }) => {
    await createAccount(page);
    await page.goto(`/app/incidents/${RECOVERED_ID}`);
    await expect(page.getByRole('heading', { level: 2, name: 'Impact' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Evidence' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Recovery receipt' })).toBeVisible();
    const levels = await page
      .locator('.pane-center')
      .evaluate((pane) =>
        [...pane.querySelectorAll('h1,h2,h3,h4,h5,h6')]
          .filter((h) => h.getBoundingClientRect().width > 0)
          .map((h) => Number(h.tagName[1])),
      );
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeLessThanOrEqual(levels[i - 1] + 1);

    // Filter chips use the control radius, not a pill.
    const chip = page.getByRole('group', { name: 'Filter incidents by status' }).getByRole('button').first();
    if (await chip.isVisible()) expect(await chip.evaluate((n) => getComputedStyle(n).borderRadius)).toBe('6px');
  });

  test('the handoff steps sit on one line when they fit and stack when they do not', async ({ page }) => {
    await createAccount(page);
    const direction = () => page.locator('.handoff-track').evaluate((n) => getComputedStyle(n).flexDirection);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/app/agents');
    await expect(page.getByRole('heading', { name: 'Handoffs' })).toBeVisible();
    // A container query decides this; give it a frame to settle.
    await expect.poll(direction).toBe('row');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(direction).toBe('column');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('a receipt for an incident the API does not know, or an invalid id, says so', async ({ page }) => {
    await createAccount(page);
    await page.goto('/app/incidents/inc_unknown0000000000/receipt');
    await expect(page.getByRole('heading', { name: 'This incident does not exist' })).toBeVisible();

    // An id the router would never accept is a page that does not exist, not a blank workbench.
    for (const path of ['/app/incidents/abc.def', '/app/incidents/abc.def/receipt', '/app/pipelines/abc.def']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: 'This page does not exist' })).toBeVisible();
    }
  });

  test('a receipt that is not written yet fills in by itself', async ({ page }) => {
    let calls = 0;
    await page.route(`**/v1/incidents/${RECOVERED_ID}/receipt`, async (route) => {
      calls += 1;
      if (calls < 2) {
        await route.fulfill({
          status: 404,
          json: { error: { code: 'RECEIPT_NOT_READY', message: 'receipt not written', retryable: true, request_id: null } },
        });
        return;
      }
      await route.fallback();
    });
    await createAccount(page);
    await page.goto(`/app/incidents/${RECOVERED_ID}/receipt`);
    await expect(page.getByText('The execution finished but the receipt is not written yet.')).toBeVisible();
    // It asks again after a couple of seconds and shows the receipt without a reload.
    await expect(page.getByRole('region', { name: 'Per-request outcomes' })).toBeVisible({ timeout: 15_000 });
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  test('buttons and inputs use the page font, not the browser default', async ({ page }) => {
    await page.goto('/signin');
    const input = page.getByLabel('Work email');
    const button = page.getByRole('button', { name: 'Sign in' });
    for (const control of [input, button]) {
      const family = await control.evaluate((node) => getComputedStyle(node).fontFamily);
      expect(family).toMatch(/Figtree/);
    }
    await createAccount(page);
    for (const control of [page.getByLabel('Period'), page.getByRole('button', { name: 'New run' })]) {
      const family = await control.evaluate((node) => getComputedStyle(node).fontFamily);
      expect(family).toMatch(/Instrument Sans/);
    }
  });

  test('a key figure keeps its definition on screen at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await createAccount(page);
    const figures = page.getByRole('region', { name: 'Key figures' });
    const cells = figures.locator('li > a[aria-describedby], li > button[aria-describedby]');
    const count = await cells.count();
    expect(count).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < count; i += 1) {
      await cells.nth(i).focus();
      const tip = page.locator(`[id="${await cells.nth(i).getAttribute('aria-describedby')}"]`);
      await expect(tip).toBeVisible();
      const box = (await tip.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    }
  });

  test('a network failure while deciding is not reported as a refusal', async ({ page }) => {
    await createAccount(page);
    await page.route(`**/v1/incidents/${AWAITING_ID}/decisions`, (route) => route.abort('failed'));
    await page.goto(`/app/incidents/${AWAITING_ID}`);
    await page.getByRole('button', { name: 'Approve plan' }).click();
    await page.getByRole('button', { name: 'Confirm approval' }).click();
    const alert = page.getByRole('alert').filter({ hasText: 'Could not reach the API' });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('may or may not have been recorded');
    await expect(alert).not.toContainText('Refused');

    // A real refusal still reads as one.
    await page.unroute(`**/v1/incidents/${AWAITING_ID}/decisions`);
    await page.route(`**/v1/incidents/${AWAITING_ID}/decisions`, (route) =>
      route.fulfill({
        status: 409,
        json: { error: { code: 'PLAN_DIGEST_MISMATCH', message: 'plan digest does not match', retryable: false, request_id: null } },
      }),
    );
    await page.getByRole('button', { name: 'Confirm approval' }).click();
    const refusal = page.getByRole('alert').filter({ hasText: 'Plan fingerprint mismatch' });
    await expect(refusal).toContainText('Refused');
  });
});
