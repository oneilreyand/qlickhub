import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import {
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';
import { sequelize } from '../../../api/src/db/sequelize.js';

/**
 * OWNER-ONLY-ADMIN-ROLE (ADR-053, AUTH-018) against PostgreSQL: on Tim & Akses an Admin sees
 * another Admin read-only and is not offered the Admin role; the Owner can still manage Admins.
 */
const password = 'Rahasia#2026';
const stamp = `${Date.now()}-${process.pid}`;
const people = {
  owner: { email: `e2e.owner.adm.${stamp}@example.test`, name: 'E2E Owner Adm' },
  admin: { email: `e2e.admin.adm.${stamp}@example.test`, name: 'E2E Admin Satu' },
  admin2: { email: `e2e.admin2.adm.${stamp}@example.test`, name: 'E2E Admin Dua' },
  qa: { email: `e2e.qa.adm.${stamp}@example.test`, name: 'E2E QA Adm' },
};
const workspaceName = `E2E Admin Role ${stamp}`;

test.beforeAll(async () => {
  await sequelize.authenticate();
  const passwordHash = await bcrypt.hash(password, 10);
  const users = Object.fromEntries(
    await Promise.all(
      Object.entries(people).map(async ([key, p]) => [
        key,
        await UserModel.create({
          ...p,
          role: 'dev',
          passwordHash,
          onboardingCompletedAt: new Date(),
        }),
      ]),
    ),
  ) as Record<keyof typeof people, UserModel>;
  const ws = await WorkspaceModel.create({
    name: workspaceName,
    slug: `e2e-admin-role-${stamp}`,
    ownerId: users.owner.id,
  });
  await WorkspaceMemberModel.bulkCreate([
    { workspaceId: ws.id, userId: users.owner.id, role: 'owner' },
    { workspaceId: ws.id, userId: users.admin.id, role: 'admin' },
    { workspaceId: ws.id, userId: users.admin2.id, role: 'admin' },
    { workspaceId: ws.id, userId: users.qa.id, role: 'qa' },
  ]);
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub|members)/);
  await page.goto('/members');
}

const cell = (page: Page, person: string) =>
  page
    .getByRole('button', { name: new RegExp(`^Ubah akses ${person} di ${workspaceName}`) })
    .first();

test('Admin sees another Admin read-only and no Admin role; Owner keeps it', async ({
  page,
}, testInfo) => {
  await login(page, people.admin.email);
  // The other Admin's cell is read-only for an Admin (AUTH-018), with the reason as a tooltip.
  await expect(cell(page, people.qa.name)).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('button', { name: new RegExp(`^Ubah akses ${people.admin2.name} di `) }),
  ).toHaveCount(0);
  await expect(
    page.getByTitle('Hanya Owner Workspace yang bisa mengubah Admin').first(),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('admin-sees-admin.png') });

  await cell(page, people.qa.name).click();
  const options = await page
    .getByRole('dialog')
    .getByLabel('Peran', { exact: true })
    .locator('option')
    .allTextContents();
  expect(options).not.toContain('Admin');
  await page.keyboard.press('Escape');

  await page.goto('about:blank');
  await page.context().clearCookies();
  await login(page, people.owner.email);
  await cell(page, people.admin2.name).click({ timeout: 30_000 });
  await expect(page.getByText('Hanya Owner yang bisa mengubah Admin')).toHaveCount(0);
  await expect(page.getByRole('dialog').getByLabel('Peran', { exact: true })).toBeEnabled();
  expect(
    await page
      .getByRole('dialog')
      .getByLabel('Peran', { exact: true })
      .locator('option')
      .allTextContents(),
  ).toContain('Admin');
});
