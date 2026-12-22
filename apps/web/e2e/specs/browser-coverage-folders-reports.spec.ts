import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { LeaderPipelineSummarySchema, MyWorkReportSchema } from '@qlick/contracts';
import { UserModel, WorkspaceMemberModel } from '../../../api/src/db/models/index.js';
import { seedFeaturePlanning } from '../support/featurePlanningSeed';

let fixture: Awaited<ReturnType<typeof seedFeaturePlanning>>;
let leaderAdmin: { email: string };
test.beforeAll(async () => {
  fixture = await seedFeaturePlanning();
  // Leader Hub is limited to Workspace Owner/Admin memberships; the planning fixture has none.
  const admin = await UserModel.create({
    email: `planning-admin-${Date.now()}-${process.pid}@example.test`,
    name: 'Planning admin',
    role: 'admin',
    passwordHash: await bcrypt.hash(fixture.password, 10),
    onboardingCompletedAt: new Date(),
  });
  await WorkspaceMemberModel.create({
    workspaceId: fixture.workspace.id,
    userId: admin.id,
    role: 'admin',
  });
  leaderAdmin = { email: admin.email };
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
const folderUrl = () => `${process.env.VITE_API_URL}/workspaces/${fixture.workspace.id}/folders`;

test('C03 C04 C05 C11 folder create, nested select, rename and archive persist across reload', async ({
  page,
}) => {
  await login(page, fixture.po.email);
  await page.goto('/work?tab=tasks');
  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole('button', { name: 'Lihat Folder' }).click();
  }
  const tree = folderTree(page);
  await expect(tree.getByRole('button', { name: 'Folder Baru' })).toBeVisible();
  await tree.getByRole('button', { name: 'Folder Baru' }).click();
  await page.getByRole('dialog').getByLabel('Nama Folder').fill('E2E Inisiatif');
  await page.getByRole('dialog').getByRole('button', { name: 'Buat Folder' }).click();
  await expect(tree.getByRole('button', { name: 'E2E Inisiatif', exact: true })).toBeVisible();
  await tree.getByRole('button', { name: 'Tambahkan subfolder ke E2E Inisiatif' }).click();
  await page.getByRole('dialog').getByLabel('Nama Folder').fill('E2E Workstream');
  await page.getByRole('dialog').getByRole('button', { name: 'Buat Folder' }).click();
  await tree.getByRole('button', { name: 'Buka E2E Inisiatif' }).click();
  await tree.getByRole('button', { name: 'E2E Workstream', exact: true }).click();
  await expect(page).toHaveURL(/folderId=/);
  await expect(page.getByRole('heading', { name: 'E2E Workstream' })).toBeVisible();

  const read = await page.request.get(folderUrl());
  expect(read.status()).toBe(200);
  const folders = (await read.json()).data.folders as Array<{
    id: string;
    name: string;
    children: Array<{ id: string; name: string }>;
  }>;
  const parent = folders.find((row) => row.name === 'E2E Inisiatif');
  expect(parent).toBeDefined();
  expect(parent!.children.some((row) => row.name === 'E2E Workstream')).toBe(true);

  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole('button', { name: 'Lihat Folder' }).click();
  }
  await folderTree(page).getByRole('button', { name: 'Ganti nama E2E Inisiatif' }).click();
  await page.getByRole('dialog').getByLabel('Nama Folder Baru').fill('E2E Inisiatif Baru');
  await page.getByRole('dialog').getByRole('button', { name: 'Simpan Nama' }).click();
  await page.reload();
  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole('button', { name: 'Lihat Folder' }).click();
  }
  await expect(
    folderTree(page).getByRole('button', { name: 'E2E Inisiatif Baru', exact: true }),
  ).toBeVisible();
  await folderTree(page).getByRole('button', { name: 'Arsipkan E2E Inisiatif Baru' }).click();
  const archiveDialog = page.getByRole('dialog', { name: 'Arsipkan "E2E Inisiatif Baru"?' });
  await archiveDialog.getByRole('button', { name: 'Arsipkan Folder' }).click();
  await expect(archiveDialog).toBeHidden();
  await expect
    .poll(async () => {
      const after = await page.request.get(folderUrl());
      expect(after.status()).toBe(200);
      return (await after.json()).data.folders.some((row: { id: string }) => row.id === parent!.id);
    })
    .toBe(false);
});

test('C12 Developer cannot create a folder through UI or authenticated API', async ({ page }) => {
  await login(page, fixture.dev.email);
  await page.goto('/work?tab=tasks');
  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole('button', { name: 'Lihat Folder' }).click();
  }
  await expect(folderTree(page).getByRole('button', { name: 'Folder Baru' })).toHaveCount(0);
  const before = await page.request.get(folderUrl());
  expect(before.status()).toBe(200);
  const denied = await page.request.post(folderUrl(), {
    data: { workspaceId: fixture.workspace.id, name: 'Denied E2E folder' },
  });
  expect(denied.status()).toBe(403);
  const after = await page.request.get(folderUrl());
  expect(after.status()).toBe(200);
  expect((await after.json()).data.folders).toEqual((await before.json()).data.folders);
});

test('B02 B03 Workspace creation appears in the switcher and persists through authenticated API', async ({
  page,
}) => {
  await login(page, fixture.po.email);
  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    await page.getByRole('button', { name: 'Buka atau tutup menu seluler' }).click();
  }
  await page.getByRole('button', { name: 'Ganti workspace' }).click();
  await page.getByRole('button', { name: 'Buat Workspace', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Buat Workspace Baru' });
  await dialog.getByLabel('Nama Workspace').fill('E2E Workspace Baru');
  await dialog.getByLabel('Deskripsi').fill('Workspace untuk pemeriksaan browser.');
  await dialog.getByRole('button', { name: 'Buat Workspace' }).click();
  await expect(page.getByRole('button', { name: 'Ganti workspace' })).toContainText(
    'E2E Workspace Baru',
  );
  const read = await page.request.get(`${process.env.VITE_API_URL}/workspaces`);
  expect(read.status()).toBe(200);
  expect(
    (await read.json()).data.some(
      (workspace: { name: string; description: string }) =>
        workspace.name === 'E2E Workspace Baru' &&
        workspace.description === 'Workspace untuk pemeriksaan browser.',
    ),
  ).toBe(true);
});

test('C01 C06 C07 Task Hub search and view changes survive reload', async ({ page }) => {
  await login(page, fixture.po.email);
  await page.goto('/work?tab=tasks');
  const search = page.getByRole('textbox', { name: 'Filter feature' });
  await search.fill('Stage Plan fixture');
  await expect(
    page.getByText('Stage Plan fixture').and(page.locator(':visible')).first(),
  ).toBeVisible();
  await expect(page.getByText('Stage Apply fixture').and(page.locator(':visible'))).toHaveCount(0);
  await page.getByRole('tab', { name: 'Kanban' }).click();
  await expect(page.getByRole('tab', { name: 'Kanban' })).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Filter feature' })).toHaveValue(
    'Stage Plan fixture',
  );
  await expect(page.getByRole('tab', { name: 'Kanban' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Jadwal Feature' }).click();
  await expect(page.getByRole('tab', { name: 'Jadwal Feature' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

// H01/H03 (Timeline Kapasitas Tim + filter anggota di /reports) tidak berlaku lagi: halaman
// Laporan dihapus atas keputusan Owner 2026-11-18 (LEADER-PIPELINE-HUB P2) dan /reports kini
// dialihkan ke Laporan Saya. Cakupan laporan diganti H09/H10 (Laporan Saya) dan H05/K07 (Leader Hub).
test('H09 H10 /reports redirects to Laporan Saya which renders the backend work report across widths', async ({
  page,
}, testInfo) => {
  await login(page, fixture.dev.email);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/me/work-report') &&
        !response.url().includes('format=csv') &&
        response.request().method() === 'GET',
    );
    await page.goto('/reports');
    await expect(page).toHaveURL(/\/my-report/);
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    const report = MyWorkReportSchema.parse((await response.json()).data);
    expect(report.workspaces.map((workspace) => workspace.id)).toContain(fixture.workspace.id);
    await expect(page.getByRole('heading', { name: 'Laporan Saya', level: 1 })).toBeVisible();
    // ROLE-REPORTS: a Developer sees the four numbers, own turn, and who they wait for.
    const [section] = report.roleSections;
    expect(section.role).toBe('developer');
    const summary = page.getByRole('list', { name: 'Ringkasan' });
    for (const label of ['Telat', 'Berisiko', 'Menunggu orang lain', 'Tepat waktu']) {
      await expect(summary.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(
      page.getByRole('heading', { name: `Giliran kamu ${section.actions.length}` }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: `Menunggu orang lain ${section.waiting.length}` }),
    ).toBeVisible();
    // Folded on a phone, open from 768px.
    const allWork = page.getByRole('button', { name: `Semua kerjaan ${report.items.length}` });
    await expect(allWork).toHaveAttribute('aria-expanded', String(width >= 768));
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: testInfo.outputPath(`my-report-${width}.png`),
      fullPage: true,
    });
  }
});

test('H05 K07 Leader Hub shows the backend pipeline to a Workspace Admin and is denied to a Developer', async ({
  page,
}, testInfo) => {
  await login(page, leaderAdmin.email);
  const pipelineResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/leader/pipeline') && response.request().method() === 'GET',
  );
  await page.goto('/leader-hub');
  const response = await pipelineResponse;
  expect(response.status()).toBe(200);
  const summary = LeaderPipelineSummarySchema.parse((await response.json()).data);
  expect(summary.workspaces.map((workspace) => workspace.id)).toContain(fixture.workspace.id);
  await expect(page.getByRole('heading', { name: /Leader Hub/, level: 1 })).toBeVisible();
  for (const feature of summary.features.slice(0, 3)) {
    await expect(page.getByText(feature.featureName, { exact: true }).first()).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath('leader-hub-admin.png'), fullPage: true });

  await page.goto('about:blank');
  await page.context().clearCookies();
  await login(page, fixture.dev.email);
  await page.goto('/leader-hub');
  await expect(page.getByRole('heading', { name: 'Akses Leader Hub Terbatas' })).toBeVisible();
  const denied = await page.evaluate(async (url) => {
    const result = await fetch(url, { credentials: 'include' });
    return result.status;
  }, `${process.env.VITE_API_URL}/leader/pipeline`);
  expect(denied).toBe(403);
});
