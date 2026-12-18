import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import {
  TaskModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';

interface TaskHubBriefFixture {
  password: string;
  workspace: { id: string; name: string };
  po: { id: string; email: string };
  dev: { id: string; email: string };
  folderName: string;
  todoFeature: { id: string; title: string };
  doneFeature: { id: string; title: string };
  unfiledFeature: { id: string; title: string };
  ownerOnlyFeature: { id: string; title: string };
}

let fixture: TaskHubBriefFixture;

test.beforeAll(async () => {
  const stamp = `${Date.now()}-${process.pid}`;
  const password = 'TaskHubBriefE2e123!';
  const passwordHash = await bcrypt.hash(password, 10);

  const [po, dev, owner] = await Promise.all([
    UserModel.create({
      email: `th-brief-po-${stamp}@example.test`,
      name: 'TaskHub Brief PO',
      role: 'po',
      passwordHash,
      onboardingCompletedAt: new Date(),
    }),
    UserModel.create({
      email: `th-brief-dev-${stamp}@example.test`,
      name: 'TaskHub Brief Dev',
      role: 'dev',
      passwordHash,
      onboardingCompletedAt: new Date(),
    }),
    UserModel.create({
      email: `th-brief-owner-${stamp}@example.test`,
      name: 'TaskHub Brief Owner',
      role: 'owner',
      passwordHash,
      onboardingCompletedAt: new Date(),
    }),
  ]);

  const workspace = await WorkspaceModel.create({
    name: `TaskHub Brief WS ${stamp}`,
    slug: `th-brief-${stamp}`,
    ownerId: po.id,
  });

  await WorkspaceMemberModel.bulkCreate([
    { workspaceId: workspace.id, userId: po.id, role: 'po' },
    { workspaceId: workspace.id, userId: dev.id, role: 'dev' },
    { workspaceId: workspace.id, userId: owner.id, role: 'owner' },
  ]);

  const devMember = await WorkspaceMemberModel.findOne({
    where: { workspaceId: workspace.id, userId: dev.id },
  });
  if (!devMember) throw new Error('TaskHub Brief fixture dev member was not persisted');
  await WorkspaceMemberSpecialtyModel.create({
    workspaceId: workspace.id,
    workspaceMemberId: devMember.id,
    specialty: 'backend',
    createdBy: po.id,
  });

  const folder = await WorkFolderModel.create({
    workspaceId: workspace.id,
    name: 'Folder Sprint Q4',
    position: 0,
    createdBy: po.id,
  });

  const todoFeature = await TaskModel.create({
    workspaceId: workspace.id,
    folderId: folder.id,
    title: 'Fitur Todo Brief',
    description: 'Menunggu brief dan pengerjaan.',
    status: 'todo',
    priority: 'medium',
    reporterId: po.id,
    position: 0,
  });

  const doneFeature = await TaskModel.create({
    workspaceId: workspace.id,
    folderId: folder.id,
    title: 'Fitur Selesai Rilis',
    description: 'Sudah selesai dikerjakan.',
    status: 'done',
    priority: 'high',
    reporterId: po.id,
    position: 1,
  });

  // Root feature without a folder (`folderId: null`), linked to `dev` via a Backend subtask.
  const unfiledFeature = await TaskModel.create({
    workspaceId: workspace.id,
    folderId: null,
    title: 'Fitur Tanpa Folder',
    description: 'Feature di luar folder dengan subtask dev.',
    status: 'in_progress',
    priority: 'high',
    reporterId: po.id,
    position: 2,
  });

  await TaskModel.create({
    workspaceId: workspace.id,
    folderId: null,
    parentTaskId: unfiledFeature.id,
    deliveryArea: 'backend',
    title: 'Subtask Backend Terlibat',
    description: 'Dikerjakan dev fixture.',
    status: 'in_progress',
    priority: 'high',
    assigneeId: dev.id,
    reporterId: po.id,
    position: 0,
  });

  const ownerOnlyFeature = await TaskModel.create({
    workspaceId: workspace.id,
    folderId: folder.id,
    title: 'Fitur Khusus Owner Lain',
    description: 'Feature milik owner tanpa keterlibatan PO atau dev.',
    status: 'todo',
    priority: 'low',
    reporterId: owner.id,
    position: 3,
  });

  fixture = {
    password,
    workspace: { id: workspace.id, name: workspace.name },
    po: { id: po.id, email: po.email },
    dev: { id: dev.id, email: dev.email },
    folderName: folder.name,
    todoFeature: { id: todoFeature.id, title: todoFeature.title },
    doneFeature: { id: doneFeature.id, title: doneFeature.title },
    unfiledFeature: { id: unfiledFeature.id, title: unfiledFeature.title },
    ownerOnlyFeature: { id: ownerOnlyFeature.id, title: ownerOnlyFeature.title },
  };
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(fixture.password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole('button', { name: 'Buka atau tutup menu seluler' }).click();
  }
  const switcher = page.getByRole('button', { name: 'Ganti workspace' });
  if (!(await switcher.innerText()).includes(fixture.workspace.name)) {
    await switcher.click();
    await page.getByRole('button', { name: fixture.workspace.name, exact: true }).click();
  }
  if (await page.getByRole('button', { name: 'Tutup navigasi' }).isVisible()) {
    await page.getByRole('button', { name: 'Tutup navigasi' }).click();
  }
}

const folderTree = (page: Page) => page.locator('nav[aria-label="Hierarki folder"]:visible').last();

test('C08 C09 C10 Task Hub status, involvement, and unfiled folder filters persist across reload', async ({
  page,
}) => {
  await login(page, fixture.po.email);
  await page.goto('/work?tab=tasks');

  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.doneFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.unfiledFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();

  // C08: Filter by status -> only matching Features remain after reload.
  const statusSelect = page.getByLabel('Filter task berdasarkan status');
  await statusSelect.selectOption('done');
  await expect(page).toHaveURL(/status=done/);
  await expect(
    page.getByText(fixture.doneFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);
  await expect(
    page.getByText(fixture.unfiledFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);

  await page.reload();
  await expect(page.getByLabel('Filter task berdasarkan status')).toHaveValue('done');
  await expect(
    page.getByText(fixture.doneFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await page.getByLabel('Filter task berdasarkan status').selectOption('ALL');
  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();

  // C10: Select "Tanpa Folder" -> only unfoldered Feature remains and survives reload.
  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole('button', { name: 'Lihat Folder' }).click();
  }
  await folderTree(page).getByRole('button', { name: 'Tanpa Folder', exact: true }).click();
  await expect(page).toHaveURL(/unfiledOnly=true/);
  await expect(page.getByRole('heading', { name: 'Tanpa Folder' })).toBeVisible();
  await expect(
    page.getByText(fixture.unfiledFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);
  await expect(
    page.getByText(fixture.doneFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tanpa Folder' })).toBeVisible();
  await expect(
    page.getByText(fixture.unfiledFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();

  // C09 (PO): Filter "Melibatkan Saya" hides uninvolved Owner's Feature and persists across reload.
  await page.goto('/work?tab=tasks');
  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.ownerOnlyFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Filter Feature yang melibatkan saya' }).click();
  await expect(page).toHaveURL(/involvement=mine/);
  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.ownerOnlyFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Filter Feature yang melibatkan saya' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.ownerOnlyFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);

  // C09 (Dev + AUTH-013): Dev only receives Features with dev's subtask and keeps them under "Melibatkan Saya".
  await page.goto('about:blank');
  await page.context().clearCookies();
  await login(page, fixture.dev.email);
  await page.goto('/work?tab=tasks');

  await expect(
    page.getByText(fixture.unfiledFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(
    page.getByText(fixture.todoFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);
  await expect(
    page.getByText(fixture.ownerOnlyFeature.title).and(page.locator(':visible')),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Filter Feature yang melibatkan saya' }).click();
  await expect(page).toHaveURL(/involvement=mine/);
  await expect(
    page.getByText(fixture.unfiledFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Filter Feature yang melibatkan saya' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByText(fixture.unfiledFeature.title).and(page.locator(':visible')).first(),
  ).toBeVisible();
});

test('D02 Product Owner edits, approves, and persists Product Brief on the PRD stage', async ({
  page,
}) => {
  await login(page, fixture.po.email);
  await page.goto(`/work/features/${fixture.todoFeature.id}?tahap=prd`);

  const briefSection = page.locator('section[aria-label="Product Brief"]');
  await expect(briefSection).toBeVisible();
  await briefSection.getByRole('button', { name: 'Edit', exact: true }).click();

  await page.locator('#product-brief-context').fill('Ringkasan checkout E2E tersimpan.');
  await briefSection.getByRole('button', { name: 'Item scope', exact: true }).click();
  await briefSection.getByLabel('Item Dalam scope 1', { exact: true }).fill('Checkout kartu lokal');
  await briefSection.getByRole('button', { name: 'Item di luar scope', exact: true }).click();
  await briefSection.getByLabel('Item Di luar scope 1', { exact: true }).fill('Pembayaran kripto');
  await briefSection.getByLabel('Status Brief Produk', { exact: true }).selectOption('approved');
  await briefSection.getByRole('button', { name: 'Simpan', exact: true }).click();

  await expect(briefSection.getByTestId('product-brief-status')).toHaveText('Disetujui');

  await page.reload();
  const reloadedBrief = page.locator('section[aria-label="Product Brief"]');
  await expect(reloadedBrief.getByTestId('product-brief-status')).toHaveText('Disetujui');
  await expect(reloadedBrief.getByText('Ringkasan checkout E2E tersimpan.')).toBeVisible();
  await expect(reloadedBrief.getByText('Checkout kartu lokal')).toBeVisible();
  await expect(reloadedBrief.getByText('Pembayaran kripto')).toBeVisible();
});
