import { expect, test } from '@playwright/test';

import { hasHorizontalOverflow } from './api-stub';

test.describe('landing page', () => {
  test('explains the product and offers account creation', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The agent finds the cause. You approve the fix.');
    await expect(page.getByRole('link', { name: 'Create account' }).first()).toHaveAttribute('href', '/signup');
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('the simulation waits for approval, then recovers', async ({ page }) => {
    // The scripted incident takes about 20 seconds to play through twice.
    test.slow();
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    // The incident starts playing when the card is scrolled into view.
    await sim.scrollIntoViewIfNeeded();

    await expect(sim.locator('.sim-stage').getByText('Waiting for your decision. Nothing has changed yet.')).toBeVisible({ timeout: 20_000 });
    await expect(sim.getByText('Failed', { exact: true })).toHaveCount(3);

    await sim.getByRole('button', { name: 'Approve plan' }).click();
    await expect(sim.locator('.sim-stage').getByText('Recovered. 3 of 3 requests completed, none unresolved.')).toBeVisible({ timeout: 20_000 });
    await expect(sim.getByText('Completed', { exact: true })).toHaveCount(3);

    // Restarting replays the whole incident. Assert on where it settles, not
    // on the sub-second "processing" frames, which a loaded machine can skip.
    await sim.getByRole('button', { name: 'Reset simulation' }).click();
    await expect(sim.locator('.sim-stage').getByText('Recovered. 3 of 3 requests completed, none unresolved.')).toBeHidden();
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible({ timeout: 20_000 });
    await expect(sim.getByText('Failed', { exact: true })).toHaveCount(3);
  });

  test('focus follows the decision, and the plan is never clipped', async ({ page }) => {
    test.slow();
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    // The incident starts playing when the card is scrolled into view.
    await sim.scrollIntoViewIfNeeded();
    const approve = sim.getByRole('button', { name: 'Approve plan' });
    await expect(approve).toBeVisible({ timeout: 20_000 });

    // The panel grows with its content instead of cutting it off.
    const stage = sim.locator('.sim-stage');
    expect(await stage.evaluate((node) => node.scrollHeight <= node.clientHeight + 1)).toBe(true);

    await approve.focus();
    await page.keyboard.press('Enter');
    await expect(sim.getByRole('status')).toHaveText('Recovered. 3 of 3 requests completed, none unresolved.', {
      timeout: 20_000,
    });
    await expect(sim.getByRole('button', { name: 'View sample receipt' })).toBeFocused();
  });

  test('approving walks the rollback, canary and replay, then opens a receipt', async ({ page }) => {
    test.slow();
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    await sim.scrollIntoViewIfNeeded();

    const approve = sim.getByRole('button', { name: 'Approve plan' });
    await expect(approve).toBeVisible({ timeout: 20_000 });

    // Each step lasts about a second, which a loaded machine can poll past.
    // Record every label the status badge shows instead, and check the order.
    // The status pill is a different element in the decision card and in the progress card, so watch the whole group.
    await sim.evaluate((root) => {
      const first = root.querySelector('[data-status-label]')?.textContent?.trim();
      const seen: string[] = first ? [first] : [];
      (window as unknown as { seen: string[] }).seen = seen;
      new MutationObserver(() => {
        const label = root.querySelector('[data-status-label]')?.textContent?.trim() ?? '';
        if (label && seen.at(-1) !== label) seen.push(label);
      }).observe(root, { childList: true, characterData: true, subtree: true });
    });
    await approve.click();
    await expect(sim.getByText('Receipt generated').first()).toBeVisible({ timeout: 10_000 });
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([
      'Awaiting approval',
      'Applying rollback',
      'Running canary',
      'Replaying requests',
      'Receipt generated',
    ]);

    const toggle = sim.getByRole('button', { name: 'View sample receipt' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    const receipt = sim.getByRole('region', { name: 'Sample recovery receipt' });
    await expect(receipt).toBeVisible();
    const json = await receipt.getByLabel('Sample receipt as JSON').textContent();
    const parsed = JSON.parse(json ?? '');
    expect(parsed.requests.map((r: { request_id: string }) => r.request_id)).toEqual(['invoice-a', 'invoice-b', 'invoice-c']);
    expect(parsed.approval.plan_digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(parsed.verification.find((c: { check: string }) => c.check === 'canary_invocation').passed).toBe(true);
    expect(await hasHorizontalOverflow(page)).toBe(false);

    await sim.getByRole('button', { name: 'Hide sample receipt' }).click();
    await expect(receipt).toBeHidden();
    await sim.getByRole('button', { name: 'Reset simulation' }).click();
    await expect(sim.getByText('Receipt generated')).toHaveCount(0);
  });

  test('rejecting the plan changes nothing', async ({ page }) => {
    // Like the other walkthrough tests: the plan takes several seconds to
    // appear, and longer on a loaded machine.
    test.slow();
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    // The incident starts playing when the card is scrolled into view.
    await sim.scrollIntoViewIfNeeded();

    await sim.getByRole('button', { name: 'Reject' }).click({ timeout: 30_000 });
    await expect(sim.locator('.sim-stage').getByText('Rejected. Nothing was changed.')).toBeVisible();
    await expect(sim.getByText('Failed', { exact: true })).toHaveCount(3);
    // No receipt for a plan that never ran; the way back is the reset link, which takes focus.
    await expect(sim.getByRole('button', { name: 'View sample receipt' })).toHaveCount(0);
    await expect(sim.getByRole('button', { name: 'Reset simulation' })).toBeFocused();
  });

  test('the example incident is labelled as simulated and offers Approve plan and Reject', async ({ page }) => {
    test.slow();
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    await sim.scrollIntoViewIfNeeded();
    await expect(sim.getByText('Example incident · Simulated')).toBeVisible({ timeout: 20_000 });
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible({ timeout: 20_000 });
    await expect(sim.getByRole('button', { name: 'Reject' })).toBeVisible();
    await expect(sim.getByText(/Expires in \d+:\d{2}/)).toBeVisible();
  });

  test('keyboard focus is visible on the primary buttons', async ({ page }) => {
    await page.goto('/');
    const cta = page.getByRole('link', { name: 'Create account' }).first();
    await cta.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(cta).toBeFocused();
    const outline = await cta.evaluate((node) => {
      const style = getComputedStyle(node);
      return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
    });
    expect(outline.style).not.toBe('none');
    expect(outline.width).toBeGreaterThan(0);
  });

  test('with reduced motion the plan is shown straight away', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    // The incident starts playing when the card is scrolled into view.
    await sim.scrollIntoViewIfNeeded();

    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible({ timeout: 2_000 });
    await sim.getByRole('button', { name: 'Approve plan' }).click();
    await expect(sim.locator('.sim-stage').getByText('Recovered. 3 of 3 requests completed, none unresolved.')).toBeVisible({ timeout: 2_000 });
  });

  test('the preview frame never claims a step the example has not reached', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    await sim.scrollIntoViewIfNeeded();
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible({ timeout: 2_000 });

    const rail = page.getByRole('region', { name: 'Rollback and canary' });
    const diff = page.getByRole('list', { name: 'Example incident figures' }).getByRole('listitem').filter({ hasText: 'Alias diff' });
    // Before the approval nothing has run and the change is only proposed.
    await expect(diff).toContainText('Proposed, not applied');
    await expect(rail.getByText('Done')).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Example incident figures' }).getByRole('listitem').filter({ hasText: 'Plan lifetime' })).toContainText('Left to decide');

    await sim.getByRole('button', { name: 'Approve plan' }).click();
    await expect(sim.locator('.sim-stage').getByText('Recovered. 3 of 3 requests completed, none unresolved.')).toBeVisible({ timeout: 5_000 });
    await expect(diff).toContainText('Applied');
    await expect(rail.getByText('Done')).toHaveCount(4);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('the state switcher shows each state, and the frame matches it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    await sim.scrollIntoViewIfNeeded();
    const switcher = sim.getByRole('group', { name: 'Show a state' });
    const diff = page.getByRole('list', { name: 'Example incident figures' }).getByRole('listitem').filter({ hasText: 'Alias diff' });
    const ttl = page.getByRole('list', { name: 'Example incident figures' }).getByRole('listitem').filter({ hasText: 'Plan lifetime' });
    const rail = page.getByRole('region', { name: 'Rollback and canary' });
    const steps = rail.getByTestId('rollback-step-status');

    // Before a plan exists, nothing is called proposed.
    await switcher.getByRole('button', { name: 'Processing' }).click();
    await expect(switcher.getByRole('button', { name: 'Processing' })).toHaveAttribute('aria-pressed', 'true');
    await expect(diff).toContainText('No plan yet');
    await expect(rail).toContainText('No plan yet');
    await expect(steps).toHaveText(['No plan yet', 'No plan yet', 'No plan yet', 'No plan yet']);

    await switcher.getByRole('button', { name: 'Expired' }).click();
    await expect(sim.getByText('Nobody decided in ten minutes. Nothing was changed.')).toBeVisible();
    await expect(ttl).toContainText('Expired');
    await expect(diff).toContainText('Not applied, plan closed');
    await expect(rail).toContainText('the alias still points to v7');
    await expect(steps).toHaveText(['Cancelled', 'Cancelled', 'Cancelled', 'Cancelled']);

    await switcher.getByRole('button', { name: 'Refused' }).click();
    await expect(sim.getByText('Refused: the plan had expired. Nothing was changed.')).toBeVisible();
    await expect(ttl).toContainText('Refused');
    await expect(steps).toHaveText(['Blocked', 'Blocked', 'Blocked', 'Blocked']);

    await switcher.getByRole('button', { name: 'Awaiting approval' }).click();
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible();
    await expect(diff).toContainText('Proposed, not applied');
    await expect(steps).toHaveText(['Next, once approved', 'Queued', 'Queued', 'Queued']);

    // Each evidence slot and each tool opens from the keyboard to show what is behind it.
    const errorLog = page.locator('summary').filter({ hasText: /^Error log(?!s)/ });
    await errorLog.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Read by: Error logs')).toBeVisible();
    const runbook = page.locator('summary').filter({ hasText: /^Runbook/ });
    await runbook.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/5 eligibility checks, 5 contraindications/)).toBeVisible();
  });

  test('the preview opens on a decision in which every figure agrees', async ({ page }) => {
    await page.goto('/');
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible();
    await expect(sim.getByText('Failed', { exact: true })).toHaveCount(3);
    await expect(page.getByRole('list', { name: 'Example incident figures' }).getByRole('listitem').filter({ hasText: 'Affected requests' })).toContainText('3');
    await expect(page.getByRole('list', { name: 'Example incident figures' }).getByRole('listitem').filter({ hasText: 'Alias diff' })).toContainText('Proposed, not applied');
    await expect(sim.getByText(/Plan fingerprint/)).toBeAttached();
    // Sign in is offered once above the fold, in the header; the browser-only note was removed on request.
    await expect(page.getByRole('main').getByRole('link', { name: 'Sign in' })).toHaveCount(0);
    await expect(page.getByText('Accounts are stored in this browser only.', { exact: false })).toHaveCount(0);
  });

  test('the refusal cases can be filtered and name their tests', async ({ page }) => {
    await page.goto('/');
    const list = page.getByRole('list', { name: 'Refusal cases' });
    await list.scrollIntoViewIfNeeded();
    await expect(list.getByRole('listitem')).toHaveCount(7);
    const filter = page.getByRole('group', { name: 'Filter refusal cases' });
    await filter.getByRole('button', { name: /Stopped/ }).click();
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await filter.getByRole('button', { name: /Refused/ }).click();
    await expect(list.getByRole('listitem')).toHaveCount(5);
    await expect(list.getByText('tests/integration/test_execution_guards.py')).toHaveCount(4);
    await filter.getByRole('button', { name: /All/ }).click();
    await expect(list.getByRole('listitem')).toHaveCount(7);
  });

  test('the three value columns and the questions are readable', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 3, name: 'Approve one plan' })).toBeVisible();

    const question = page.getByText('What can the agent change?');
    await question.click();
    await expect(page.getByText('The investigator has five tools and all of them only read.')).toBeVisible();
  });

  test('field notes open from the home page and link to each other', async ({ page }) => {
    await page.goto('/');
    // The footer links to the same note, so pick the card in the Field notes section.
    await page.getByRole('article').getByRole('link', { name: 'What a ten-minute expiry buys you' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('What a ten-minute expiry buys you');
    await expect(page).toHaveTitle('What a ten-minute expiry buys you | IncidentPilot');
    await expect(page.getByRole('heading', { name: 'Three checks before anything changes' })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);

    await page.getByRole('main').getByRole('link', { name: 'All field notes' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Field notes');
    await expect(page.getByRole('article')).toHaveCount(3);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('a field note that does not exist shows a way home', async ({ page }) => {
    await page.goto('/notes/no-such-note');
    await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
  });

  test('an unknown address shows a way home', async ({ page }) => {
    await page.goto('/nope');
    await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
    await page.getByRole('link', { name: 'Go to the home page' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('The agent finds the cause');
  });
  test('Watch the demo plays the example from the first failure', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Watch the demo' }).click();
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    await expect(sim.getByRole('group', { name: 'Show a state' }).getByRole('button', { name: 'Processing' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#demo')).toBeInViewport();
    // It really plays: the plan goes away while the requests fail and the evidence is read, then comes back for a decision.
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeHidden();
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible({ timeout: 30_000 });
  });

  test('with reduced motion, Watch the demo opens straight on the plan', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.getByRole('button', { name: 'Watch the demo' }).click();
    const sim = page.getByRole('group', { name: 'Example incident, simulated' });
    await expect(sim.getByRole('button', { name: 'Approve plan' })).toBeVisible();
  });

  test('the footer offers the newsletter without sending anything, and keeps the MIT line', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('heading', { name: 'Stay in the loop' })).toBeVisible();
    await footer.getByLabel('Your email').fill('reader@example.test');
    await footer.getByRole('button', { name: 'Subscribe' }).click();
    await expect(footer.getByText('Sign-up is not connected yet, so nothing was sent or saved.')).toBeVisible();
    await expect(footer).toContainText('Open source under the MIT licence.');
    for (const column of ['Product', 'Field notes', 'Open source', 'Account and support']) {
      await expect(footer.getByRole('heading', { name: column, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: 'Run it yourself' })).toBeAttached();
  });

  test('on a phone the header keeps Sign in and puts the section links in a menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Sign in' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Create account' })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);

    const toggle = header.getByRole('button', { name: 'Open menu' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(header.getByRole('button', { name: 'Overview' })).toHaveCount(0);
    await toggle.click();
    const close = header.getByRole('button', { name: 'Close menu' });
    await expect(close).toHaveAttribute('aria-expanded', 'true');
    await expect(close).toHaveAttribute('aria-controls', /.+/);
    await expect(header.getByRole('button', { name: 'Overview' })).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);

    // Escape closes the menu and puts focus back on its button.
    await page.keyboard.press('Escape');
    await expect(header.getByRole('button', { name: 'Open menu' })).toBeFocused();
    await expect(header.getByRole('button', { name: 'Overview' })).toHaveCount(0);

    // Choosing a link closes it too.
    await header.getByRole('button', { name: 'Open menu' }).click();
    await header.getByRole('button', { name: 'Safeguards' }).click();
    await expect(header.getByRole('button', { name: 'Open menu' })).toBeVisible();
  });
});
