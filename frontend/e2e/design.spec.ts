import { expect, test } from '@playwright/test';

import { AWAITING_ID, RECOVERED_ID, createAccount, hasHorizontalOverflow, stubApi } from './api-stub';

const CONSOLE_PATHS = [
  '/app',
  '/app/incidents',
  '/app/pipelines',
  '/app/agents',
  '/app/performance',
  '/app/history',
  '/app/playbooks',
  '/app/integrations',
  '/app/settings',
  '/app/inspector',
  '/app/connect',
];

test.beforeEach(async ({ page }) => {
  await stubApi(page);
});

test('public pages set type in Figtree, the console in Instrument Sans', async ({ page }) => {
  await page.goto('/');
  const h1 = await page.locator('h1').first().evaluate((n) => getComputedStyle(n).fontFamily);
  expect(h1).toMatch(/Figtree/i);
  await createAccount(page);
  const h1App = await page.getByRole('heading', { level: 1 }).first().evaluate((n) => getComputedStyle(n).fontFamily);
  expect(h1App).toMatch(/Instrument Sans/i);
});

test('no element uses a serif or italic accent', async ({ page }) => {
  await page.goto('/');
  const offenders = await page.evaluate(
    () =>
      [...document.querySelectorAll('body *')].filter((n) => {
        const s = getComputedStyle(n);
        return /serif/i.test(s.fontFamily.replace(/sans-serif/gi, '')) || s.fontStyle === 'italic';
      }).length,
  );
  expect(offenders).toBe(0);
});

test('console surfaces have no blur or glow', async ({ page }) => {
  await createAccount(page);
  const blurred = await page.evaluate(
    () =>
      [...document.querySelectorAll('.app *')].filter((n) => {
        const s = getComputedStyle(n);
        return s.backdropFilter !== 'none' && s.backdropFilter !== '';
      }).length,
  );
  expect(blurred).toBe(0);
  const aurora = await page.locator('.app-main').evaluate((n) => getComputedStyle(n).backgroundImage);
  expect(aurora).toBe('none');
});

test('public and sign-in pages use flat surfaces', async ({ page }) => {
  for (const path of ['/', '/signin', '/signup']) {
    await page.goto(path);
    const found = await page.evaluate(() => {
      const all = [...document.querySelectorAll('body *')];
      const images = all.filter((n) => getComputedStyle(n).backgroundImage.includes('url(')).length;
      const blurred = all.filter((n) => {
        const s = getComputedStyle(n);
        return s.backdropFilter !== 'none' && s.backdropFilter !== '';
      }).length;
      const bodyImage = getComputedStyle(document.body).backgroundImage.includes('url(');
      const sky = document.querySelectorAll('.sky-backdrop').length;
      return { images, blurred, bodyImage, sky };
    });
    expect(found, path).toEqual({ images: 0, blurred: 0, bodyImage: false, sky: 0 });
  }
});

test('no console page uses uppercase mono labels or 01/02 numbering', async ({ page }) => {
  test.setTimeout(120_000); // eleven full page loads
  await createAccount(page);
  for (const path of CONSOLE_PATHS) {
    await page.goto(path);
    await page.locator('.app h1').first().waitFor();
    const found = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.app main *')];
      const uppercaseMono = all.filter((el) => {
        const s = getComputedStyle(el);
        return s.textTransform === 'uppercase' && /mono/i.test(s.fontFamily);
      }).length;
      // 01 / 02 step numbering: a short element whose whole text is a
      // zero-padded number.
      const numbering = all.filter(
        (el) => el.children.length === 0 && /^0\d\.?$/.test((el.textContent ?? '').trim()),
      ).length;
      return { uppercaseMono, numbering };
    });
    expect(found, path).toEqual({ uppercaseMono: 0, numbering: 0 });
  }
});

test('the console carries no glass class names, eyebrows or badge chips above headings', async ({ page }) => {
  test.setTimeout(120_000); // eleven full page loads
  await createAccount(page);
  for (const path of CONSOLE_PATHS) {
    await page.goto(path);
    await page.locator('.app h1').first().waitFor();
    const found = await page.evaluate(() => {
      // Icons such as lucide's hourglass carry "glass" in their class; only
      // the retired glass-layer names count.
      const glass = [...document.querySelectorAll('.app :not(svg)[class]')].filter((n) =>
        /(^|\s)glass(-|\s|$)/.test(n.getAttribute('class') ?? ''),
      ).length;
      const eyebrows = [...document.querySelectorAll('.app main [class*="eyebrow"], .app main [class*="kicker"]')].length;
      // A chip sitting directly before a heading in the same container.
      const chipsAboveHeadings = [...document.querySelectorAll('.app main h1, .app main h2, .app main h3')].filter((h) => {
        const prev = h.previousElementSibling;
        return Boolean(prev && /badge|chip|pill/i.test(prev.className));
      }).length;
      return { glass, eyebrows, chipsAboveHeadings };
    });
    expect(found, path).toEqual({ glass: 0, eyebrows: 0, chipsAboveHeadings: 0 });
  }
});

test('console type uses the Instrument Sans weights', async ({ page }) => {
  test.setTimeout(120_000); // eleven full page loads
  await createAccount(page);
  for (const path of CONSOLE_PATHS) {
    await page.goto(path);
    const h1 = page.locator('.app h1').first();
    await h1.waitFor();
    const weight = await h1.evaluate((n) => Number(getComputedStyle(n).fontWeight));
    expect(weight, path).toBeGreaterThanOrEqual(500);
    expect(weight, path).toBeLessThanOrEqual(540);
  }
  const nav = await page
    .locator('.app nav a')
    .first()
    .evaluate((n) => ({ family: getComputedStyle(n).fontFamily, weight: Number(getComputedStyle(n).fontWeight) }));
  expect(nav.family).toMatch(/Instrument Sans/i);
  expect(nav.weight).toBeGreaterThanOrEqual(450);
  expect(nav.weight).toBeLessThanOrEqual(490);
});

test('no console page scrolls sideways at 320 px', async ({ page }) => {
  test.setTimeout(120_000); // eleven full page loads
  await createAccount(page);
  await page.setViewportSize({ width: 320, height: 720 });
  for (const path of CONSOLE_PATHS) {
    await page.goto(path);
    await page.locator('.app h1').first().waitFor();
    expect(await hasHorizontalOverflow(page), path).toBe(false);
  }
});

test('dialogs and overlays outside the shell still use Instrument Sans', async ({ page }) => {
  await createAccount(page);
  await page.getByRole('button', { name: 'Search incidents' }).click();
  const dialog = page.getByRole('dialog').first();
  await dialog.waitFor();
  const family = await dialog.evaluate((n) => getComputedStyle(n).fontFamily);
  expect(family).toMatch(/Instrument Sans/i);
});

test('pending, stale, unavailable and zero each look different', async ({ page }) => {
  test.setTimeout(60_000);
  // Hold the event logs back so the figures that need them stay pending.
  let releaseEvents: () => void = () => undefined;
  const eventsHeld = new Promise<void>((resolve) => {
    releaseEvents = resolve;
  });
  await page.route('**/v1/incidents/*/events*', async (route) => {
    await eventsHeld;
    await route.fallback();
  });
  await createAccount(page);

  await page.goto('/app/pipelines');
  const events = page.getByRole('list', { name: 'All runs' }).getByRole('listitem').filter({ hasText: 'Events recorded' });
  await expect(events.locator('.data-pending')).toHaveText('Loading');
  releaseEvents();
  await expect(events).toHaveText(/Events recorded\s*\d+/);
  await expect(events.locator('.data-pending')).toHaveCount(0);

  // Unavailable says so and why; zero is the figure 0 in ordinary ink.
  const LIST = /\/v1\/incidents(\?.*)?$/;
  await page.unroute('**/v1/incidents/*/events*');
  await page.route(LIST, (route) => route.fulfill({ json: { items: [], next_cursor: null } }));
  await page.goto('/app/agents');
  const stats = page.locator('.agent-stats');
  const zero = stats.locator('div').filter({ hasText: 'Incidents opened' }).locator('dd');
  const missing = stats.locator('div').filter({ hasText: 'Median duration' }).locator('dd');
  await expect(zero).toHaveText('0');
  await expect(missing).toHaveText('Not available (no investigations yet)');
  const colour = (n: import('@playwright/test').Locator) => n.evaluate((el) => getComputedStyle(el.firstElementChild ?? el).color);
  expect(await colour(missing)).not.toBe(await colour(zero));

  // Stale: once the list stops answering, the inspector keeps the last sync
  // time and says it is refreshing.
  await page.unroute(LIST);
  await page.goto('/app/inspector');
  const synced = page.getByRole('list', { name: 'Context' }).getByRole('listitem').filter({ hasText: 'Synced' });
  await expect(synced.locator('time')).toBeVisible();
  await page.route(LIST, (route) =>
    route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE', message: 'down', retryable: true, request_id: null } } }),
  );
  await expect(synced.locator('.data-stale')).toHaveText(/^Updated .+, refreshing$/, { timeout: 15_000 });
});

test('nothing in the console is heavier than the 520 title weight', async ({ page }) => {
  test.setTimeout(150_000); // thirteen full page loads
  await createAccount(page);
  for (const path of [...CONSOLE_PATHS, `/app/incidents/${AWAITING_ID}`, `/app/incidents/${RECOVERED_ID}`, `/app/pipelines/${AWAITING_ID}`]) {
    await page.goto(path);
    await page.locator('.app h1').first().waitFor();
    // Let lists, the event log and the plan arrive so their text is drawn:
    // pages that list incidents show the stubbed ids, and no loading marker is left.
    const main = page.locator('.app .app-main');
    if (path === '/app' || path === '/app/incidents') await expect(main).toContainText(AWAITING_ID);
    if (path === `/app/incidents/${AWAITING_ID}`) await expect(main).toContainText('Version 7 points at a table the processor cannot read');
    if (path === `/app/pipelines/${AWAITING_ID}`) await expect(main).toContainText('Recovery plan prepared');
    if (path.endsWith(RECOVERED_ID)) await expect(main.getByRole('heading', { name: 'Recovery receipt' })).toBeVisible();
    await expect(main.locator('[aria-busy="true"], .skeleton, .data-pending')).toHaveCount(0);
    const heavy = await page.evaluate(() =>
      [...document.querySelectorAll('.app .app-main *')]
        .filter((el) => (el.textContent ?? '').trim() !== '' && Number(getComputedStyle(el).fontWeight) > 540)
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(' ').join('.')} ${getComputedStyle(el).fontWeight}`),
    );
    expect(heavy, path).toEqual([]);
  }
});

test('the investigator is never called a model while capabilities load', async ({ page }) => {
  test.setTimeout(60_000);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  // Hold capabilities from the start, then move inside the app so the shell
  // keeps waiting on that one request.
  await page.route('**/v1/capabilities', async (route) => {
    await held;
    await route.fallback();
  });
  await createAccount(page);
  await page.goto('/app/integrations');
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Investigator', exact: true }) });
  await expect(row).toBeVisible();
  await expect(page.locator('.app .app-main')).not.toContainText(/model/i);
  await expect(row.locator('.data-pending').first()).toHaveText('Loading');
  release();
  await expect(row).toContainText('Rules-based. No language model is called.');
});
