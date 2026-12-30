import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import {
  TaskAttachmentModel,
  TaskModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';

/**
 * WORKSPACE-PERMANENT-DELETE (RFA-100): the Owner archives and permanently deletes a Workspace that
 * has a Subtask and an attachment. Disposable PostgreSQL fixtures; that the stored file itself goes
 * is proven by `workspacePermanentDeletionApiIntegration`.
 */
const password = 'HapusE2e123!';
let owner: UserModel;
let admin: UserModel;
let target: WorkspaceModel;
let kept: WorkspaceModel;
let featureId: string;

test.beforeEach(async () => {
  const stamp = `${Date.now()}-${process.pid}`;
  const passwordHash = await bcrypt.hash(password, 10);
  const person = (key: string, name: string) =>
    UserModel.create({
      email: `hapus-${key}-${stamp}@example.test`,
      name,
      role: 'dev',
      passwordHash,
      onboardingCompletedAt: new Date(),
    });
  [owner, admin] = await Promise.all([
    person('owner', 'Hapus Owner'),
    person('admin', 'Hapus Admin'),
  ]);
  const workspace = async (name: string) => {
    const created = await WorkspaceModel.create({
      name: `${name} ${stamp}`,
      slug: `${name.toLowerCase().replace(/ /g, '-')}-${stamp}`,
      ownerId: owner.id,
    });
    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: created.id, userId: owner.id, role: 'owner' },
      { workspaceId: created.id, userId: admin.id, role: 'admin' },
    ]);
    return created;
  };
  target = await workspace('Akan Dihapus');
  kept = await workspace('Tetap Ada');

  const folder = await WorkFolderModel.create({
    workspaceId: target.id,
    name: 'Folder',
    createdBy: owner.id,
  });
  const base = { workspaceId: target.id, folderId: folder.id, reporterId: owner.id } as const;
  const feature = await TaskModel.create({ ...base, title: 'Feature' });
  await TaskModel.create({
    ...base,
    title: 'Subtask',
    parentTaskId: feature.id,
    deliveryArea: 'backend',
  });
  featureId = feature.id;
});

async function openDangerZone(page: Page, as: UserModel) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(as.email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
  await page.evaluate((id) => sessionStorage.setItem('active_workspace_id', id), target.id);
  await page.goto('/workspaces/settings?tab=bahaya');
  await expect(page.getByRole('heading', { name: target.name })).toBeVisible();
}

test('Owner archives and permanently deletes a Workspace with a Subtask and an attachment', async ({
  page,
}) => {
  await openDangerZone(page, owner);
  const uploaded = await page.request.post(
    `${process.env.VITE_API_URL}/workspaces/${target.id}/tasks/${featureId}/attachments`,
    {
      multipart: {
        category: 'general',
        file: { name: 'bukti.txt', mimeType: 'text/plain', buffer: Buffer.from('bukti') },
      },
    },
  );
  expect(uploaded.status()).toBe(201);
  await expect(page.getByRole('button', { name: 'Hapus Permanen' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Arsipkan Workspace' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Arsipkan Workspace' }).click();

  await page.getByRole('button', { name: 'Hapus Permanen' }).click();
  const modal = page.getByRole('dialog');
  const confirm = modal.getByRole('button', { name: 'Hapus Permanen' });
  await expect(confirm).toBeDisabled();
  await modal.getByRole('textbox').fill('nama yang salah');
  await expect(confirm).toBeDisabled();
  await modal.getByRole('textbox').fill(target.name);
  await confirm.click();

  await expect(page.getByText('Workspace dihapus permanen.')).toBeVisible();
  expect(await WorkspaceModel.findByPk(target.id)).toBeNull();
  expect(await TaskModel.count({ where: { workspaceId: target.id }, paranoid: false })).toBe(0);
  expect(await TaskAttachmentModel.count({ where: { workspaceId: target.id } })).toBe(0);

  // DANGER-ZONE-EXIT: the next Workspace must not be offered for archiving right away, and Back must
  // not return to its danger zone.
  await expect(page).toHaveURL(/\/work\?tab=tasks/);
  await expect(page.getByRole('button', { name: 'Arsipkan Workspace' })).toHaveCount(0);
  await page.goBack();
  await expect(page).not.toHaveURL(/tab=bahaya/);

  // The app moves on to the remaining Workspace and stays usable after a reload.
  await page.goto('/workspaces/settings');
  await expect(page.getByRole('heading', { name: kept.name })).toBeVisible();
  await expect(page.getByText(target.name)).toHaveCount(0);
});

test('Admin of an archived Workspace is not offered permanent deletion', async ({ page }) => {
  await target.update({ archivedAt: new Date() });
  await openDangerZone(page, admin);
  await expect(page.getByRole('button', { name: 'Hapus Permanen' })).toHaveCount(0);
  const denied = await page.request.delete(`${process.env.VITE_API_URL}/workspaces/${target.id}`, {
    data: { confirmationName: target.name },
  });
  expect(denied.status()).toBe(403);
  expect(await WorkspaceModel.findByPk(target.id)).not.toBeNull();
});
