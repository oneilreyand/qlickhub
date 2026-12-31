import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import {
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';
import { sequelize } from '../../../api/src/db/sequelize.js';

/**
 * WORK-MUTATION-ROLES (ADR-063) against PostgreSQL: a role waits until open work has moved, an end of
 * access warns about it, and work of someone whose access ended keeps their name.
 */
const password = 'Rahasia#2026';

async function seed(suffix: string) {
  await sequelize.authenticate();
  const stamp = `${Date.now()}-${process.pid}-${suffix}`;
  const passwordHash = await bcrypt.hash(password, 10);
  const user = (key: string, name: string) =>
    UserModel.create({
      email: `e2e.${key}.wmr.${stamp}@example.test`,
      name,
      role: 'dev',
      passwordHash,
      onboardingCompletedAt: new Date(),
    });
  const owner = await user('owner', 'E2E Pemilik');
  const qa = await user('qa', 'E2E Rina QA');
  const former = await user('former', 'E2E Rudi Lama');
  const workspace = await WorkspaceModel.create({
    name: `E2E Peran Kerja ${stamp}`,
    slug: `e2e-wmr-${stamp}`,
    ownerId: owner.id,
  });
  const member = (userId: string, role: 'owner' | 'qa', expiresAt: Date | null = null) =>
    WorkspaceMemberModel.create({ workspaceId: workspace.id, userId, role, expiresAt });
  await member(owner.id, 'owner');
  await member(qa.id, 'qa');
  await member(former.id, 'qa', new Date(Date.now() - 60_000));
  const feature = await TaskModel.create({
    workspaceId: workspace.id,
    title: 'Feature peran kerja',
    status: 'in_progress',
    priority: 'medium',
    reporterId: owner.id,
  });
  const subtask = (title: string, assigneeId: string, status: 'in_progress' | 'done') =>
    TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: feature.id,
      title,
      deliveryArea: 'qa',
      status,
      priority: 'medium',
      assigneeId,
      reporterId: owner.id,
    });
  const open = await subtask('Uji pembayaran', qa.id, 'in_progress');
  await subtask('Uji lama', former.id, 'done');
  return { owner, qa, workspace, feature, open };
}

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub|members)/);
}

test('a role waits for open work, and former assignees keep their name', async ({
  page,
}, testInfo) => {
  const data = await seed(testInfo.project.name);
  await login(page, data.owner.email);

  await page.goto('/members');
  const cell = page
    .getByRole('button', { name: new RegExp(`^Ubah akses ${data.qa.name} di `) })
    .first();
  await cell.click({ timeout: 30_000 });
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Hari terakhir akses').fill('2030-01-31');
  await expect(dialog.getByRole('status')).toContainText('masih memegang 1 kerjaan');
  await dialog.getByLabel('Peran', { exact: true }).selectOption('support');
  await expect(dialog.getByText('Alihkan kerjaannya dulu')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Simpan', exact: true })).toBeDisabled();
  await page.screenshot({ path: testInfo.outputPath('role-held-by-work.png') });

  await page.goto(`/work/features/${data.feature.id}?tahap=task`);
  await expect(page.getByText('E2E Rudi Lama (tidak aktif)').first()).toBeVisible({
    timeout: 30_000,
  });
  await page.screenshot({ path: testInfo.outputPath('former-assignee.png'), fullPage: true });

  // Once the work has moved, the same change is saved.
  await data.open.update({ assigneeId: null });
  await page.goto('/members');
  await cell.click({ timeout: 30_000 });
  await dialog.getByLabel('Peran', { exact: true }).selectOption('support');
  await dialog.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const saved = await WorkspaceMemberModel.findOne({
    where: { workspaceId: data.workspace.id, userId: data.qa.id },
  });
  expect(saved?.role).toBe('support');
});
