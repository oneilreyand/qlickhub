import { expect, test } from '@playwright/test';

test('A01 A02 unauthenticated deep links return to login and invalid credentials stay there', async ({
  page,
}) => {
  await page.goto('/reports', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Alamat Email').fill('unknown@example.test');
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill('IncorrectPassword123!');
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: 'Masuk ke Qlick Hub' })).toBeVisible();
});

test('A07 reset page removes one-time token from browser URL before submission', async ({
  page,
}) => {
  await page.goto('/reset-password#token=browser-fixture-token');
  await expect(page.getByRole('heading', { name: 'Buat Kata Sandi Baru' })).toBeVisible();
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.locator('#new-password-input')).toBeEnabled();
});

test('K01 login and reset forms have no horizontal overflow at phone, tablet and desktop widths', async ({
  page,
}, testInfo) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of ['/login', '/reset-password']) {
      await page.goto(route);
      await expect(page.locator('form')).toBeVisible();
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `${route} at ${width}px`).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: testInfo.outputPath(`auth-${route.slice(1)}-${width}.png`),
        fullPage: true,
      });
    }
  }
});
