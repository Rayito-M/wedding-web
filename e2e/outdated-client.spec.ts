import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { CONFIG_PUBLIC, installApiMocks } from './support/api-mocks';

/**
 * The too-old-client error becomes a reload prompt (hub ADR-0037 §7, T294).
 * No breaking contract change is in flight, so the error is mocked in the
 * shape `wedding-api`'s `AllExceptionsFilter` would send it.
 */
const OUTDATED = {
  statusCode: 426,
  timestamp: '2026-12-24T12:00:00.000Z',
  path: '/v1/any',
  message: { code: 'CLIENT_OUTDATED' },
};

const copy = (lang: 'es' | 'en' | 'fr') =>
  (
    JSON.parse(readFileSync(path.resolve(__dirname, `../public/i18n/${lang}.json`), 'utf8')) as {
      appUpdate: Record<'title' | 'message' | 'reload' | 'later', string>;
    }
  ).appUpdate;

const refuse = (page: Page, url: string) =>
  page.route(url, (route) =>
    route.fulfill({ status: 426, contentType: 'application/json', body: JSON.stringify(OUTDATED) }),
  );

test('the very first call refused: prompt, not the error screen, and Reload recovers', async ({
  page,
}) => {
  await installApiMocks(page);
  let outdated = true;
  await page.route('**/v1/config/public', (route) =>
    outdated
      ? route.fulfill({
          status: 426,
          contentType: 'application/json',
          body: JSON.stringify(OUTDATED),
        })
      : route.fulfill({ contentType: 'application/json', body: JSON.stringify(CONFIG_PUBLIC) }),
  );
  await page.goto('/');

  const en = copy('en');
  const dialog = page.getByRole('dialog', { name: en.title });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(en.message)).toBeVisible();
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('426');

  // A marker on `window` survives a route change but not a document reload.
  await page.evaluate(() => Object.assign(window, { staleBundle: true }));
  outdated = false;
  await Promise.all([
    page.waitForEvent('load'),
    dialog.getByRole('button', { name: en.reload }).click(),
  ]);
  await expect(page.getByText('Save the date')).toBeVisible();
  expect(await page.evaluate(() => 'staleBundle' in window)).toBe(false);
  await expect(dialog).toHaveCount(0);
});

for (const lang of ['es', 'fr'] as const) {
  test(`a call refused mid-use prompts in ${lang}`, async ({ page }) => {
    await installApiMocks(page);
    await refuse(page, '**/v1/auth/otp/request');
    await page.goto('/login');
    await page.getByRole('button', { name: /^EN/ }).click();
    await page.getByRole('button', { name: new RegExp(`${lang.toUpperCase()}$`) }).click();
    await page.locator('input[type="tel"]').fill('655012118');
    await page.locator('input[type="tel"]').press('Enter');

    const t = copy(lang);
    const dialog = page.getByRole('dialog', { name: t.title });
    await expect(dialog.getByText(t.message)).toBeVisible();
    await dialog.getByRole('button', { name: t.later }).click();
    await expect(dialog).toHaveCount(0);
  });
}
