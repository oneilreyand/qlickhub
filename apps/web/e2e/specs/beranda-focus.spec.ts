import { expect, test, type Page } from '@playwright/test';
import { pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * BERANDA-FOCUS (UX-POLISH-AUDIT UXP-8, F10, D3) against PostgreSQL: Beranda shows Tugas Saya
 * above the fold and no illustration carousel.
 */
test.beforeAll(async () => {
  await seedQaPageWork();
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
}

test('Beranda puts Tugas Saya above the fold without the banner', async ({ page }, testInfo) => {
  await login(page, pageUsers.dev.email);
  await page.goto('/work?tab=overview');
  await expect(page.getByRole('heading', { level: 1, name: 'Beranda' })).toBeVisible({
    timeout: 30_000,
  });
  const shortcut = page.getByRole('link', { name: /Tugas Saya.*Aktif/ });
  await expect(shortcut).toBeVisible();
  await expect(shortcut).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Sorotan ikhtisar' })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('beranda.png') });
});
