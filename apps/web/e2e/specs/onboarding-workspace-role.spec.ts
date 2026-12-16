import { expect, test } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { UserModel, WorkspaceMemberModel } from '../../../api/src/db/models/index.js';
import { pageContext, pagePassword, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * ONBOARDING-WORKSPACE-ROLE against PostgreSQL: a person whose account role is QA but who is Admin
 * in the active Workspace is guided as Owner/Admin, as on Production 2026-12-16.
 */
let email = '';

test.beforeAll(async () => {
  await seedQaPageWork();
  email = `e2e.onb.admin.${Date.now()}-${process.pid}@example.test`;
  const user = await UserModel.create({
    email,
    name: 'E2E Onboarding Admin',
    role: 'qa',
    passwordHash: await bcrypt.hash(pagePassword, 10),
    onboardingCompletedAt: null,
  });
  await WorkspaceMemberModel.create({
    workspaceId: pageContext.workspaceId,
    userId: user.id,
    role: 'admin',
  });
});

test('onboarding shows the Workspace role, not the account role', async ({ page }, testInfo) => {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Onboarding Panduan Peran Tim')).toBeVisible({ timeout: 30_000 });
  await expect(dialog.getByText('Workspace Owner & Admin')).toBeVisible();
  await expect(dialog.getByText('Quality Assurance (QA Engineer)')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('onboarding-admin.png') });
});
