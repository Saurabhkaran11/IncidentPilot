import { expect, test } from '@playwright/test';

import { createAccount, stubApi } from './api-stub';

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
