import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { UserModel, WorkspaceMemberModel } from '../../../api/src/db/models/index.js';
import { pageContext, pagePassword, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * DEV-SPECIALTY-HINT (UX-POLISH-AUDIT UXP-7, F13) against PostgreSQL: a Developer without a
 * specialty and without work sees why Tugas Saya is empty and who can fix it.
 */
let email = '';

test.beforeAll(async () => {
  await seedQaPageWork();
  email = `e2e.dev.nospec.${Date.now()}-${process.pid}@example.test`;
  const user = await UserModel.create({
    email,
    name: 'E2E Dev Tanpa Spesialisasi',
    role: 'dev',
    passwordHash: await bcrypt.hash(pagePassword, 10),
    onboardingCompletedAt: new Date(),
  });
  await WorkspaceMemberModel.create({
    workspaceId: pageContext.workspaceId,
    userId: user.id,
    role: 'dev',
  });
});

async function login(page: Page) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
  await page.goto('/my-tasks');
  await expect(page.getByRole('heading', { name: 'Tugas Saya' })).toBeVisible({ timeout: 30_000 });
}

test('Developer without a specialty learns why Tugas Saya is empty', async ({ page }, testInfo) => {
  await login(page);
  await expect(page.getByText('Belum ada pekerjaan')).toBeVisible();
  await expect(page.getByText(/Spesialisasi Developer Anda .* belum diatur/)).toBeVisible();
  await expect(page.getByText(/Minta Owner atau Admin mengaturnya di Tim & Akses/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('dev-no-specialty.png'), fullPage: true });
});
