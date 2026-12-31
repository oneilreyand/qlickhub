import { expect, test, type Locator, type Page } from '@playwright/test';
import { BugModel, TaskModel, WorkspaceMemberModel } from '../../../api/src/db/models/index.js';
import { seedBugSources } from '../support/bugSourcesSeed';

/** BUG-DETAIL-WORKLOAD-LAYOUT: cards share the page edges, and Subtask titles keep their width. */
let fixture: Awaited<ReturnType<typeof seedBugSources>>;
let productionBug: BugModel;
let triageBug: BugModel;
let longSubtask: TaskModel;

test.beforeAll(async () => {
  fixture = await seedBugSources();
  await WorkspaceMemberModel.update(
    { role: 'admin' },
    { where: { workspaceId: fixture.workspace.id, userId: fixture.qa.id } },
  );
  const bug = (values: Record<string, unknown>) =>
    BugModel.create({
      workspaceId: fixture.workspace.id,
      featureTaskId: fixture.feature.id,
      severity: 'low',
      reproductionDetails: 'Jalankan uji lalu buka riwayat run.',
      createdBy: fixture.dev.id,
      ...values,
    } as never);
  productionBug = await bug({
    title: 'Hasil uji tidak tampil di riwayat',
    requirementId: fixture.requirement.id,
    assigneeId: fixture.dev.id,
    status: 'open',
    environment: 'production',
    source: 'production',
  });
  triageBug = await bug({
    title: 'Temuan menunggu triase',
    status: 'needs_triage',
    environment: 'staging',
    source: 'dev_finding',
  });
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const subtask = (title: string, startDate: string, dueDate: string, effort: string | null) =>
    TaskModel.create({
      workspaceId: fixture.workspace.id,
      parentTaskId: fixture.feature.id,
      deliveryArea: 'backend',
      title,
      status: 'todo',
      priority: 'medium',
      reporterId: fixture.qa.id,
      assigneeId: fixture.dev.id,
      effort,
      startDate,
      dueDate,
    } as never);
  longSubtask = await subtask(
    '[BE] API Folder 2-Level, Feature/Subtask CRUD, Search, Discussion, & Activity',
    day(-12),
    day(-8),
    null,
  );
  await subtask('[BE] Schema & API Master Poli, Nakes & Tarif Tindakan', day(-10), day(-7), 'm');
  await subtask('[BE] Laporan refund bulanan', day(0), day(6), 's');
});

async function login(page: Page) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(fixture.qa.email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(fixture.password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/, { timeout: 30_000 });
}

const box = async (locator: Locator) => {
  await expect(locator).toBeVisible();
  const { x, y, width, height } = (await locator.boundingBox())!;
  return { left: Math.round(x), top: Math.round(y), right: Math.round(x + width), height };
};

const fitsWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('production follow-up sits beside the fix history, on the edges of the page', async ({
  page,
}, testInfo) => {
  await login(page);
  await page.goto(`/work/bugs/${productionBug.id}`);
  const what = page.locator('[aria-labelledby="bug-what"]');
  const info = page.getByRole('complementary', { name: 'Info Bug' });
  const followUp = page.locator('[aria-labelledby="production-bug-follow-up-title"]');
  const history = page.locator('[aria-labelledby="bug-history"]');

  const widths = testInfo.project.name === 'desktop-chromium' ? [1680, 1280, 768] : [390];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await expect(followUp).toBeVisible();
    await page.mouse.move(width - 5, 600);
    await page.waitForTimeout(400);
    const [w, i, f, h] = [
      await box(what),
      await box(info),
      await box(followUp),
      await box(history),
    ];
    expect(f.left, `${width}`).toBe(w.left);
    expect(h.right, `${width}`).toBe(i.right);
    if (width >= 1024) {
      expect(h.top).toBe(f.top);
      expect(Math.round(h.height)).toBe(Math.round(f.height));
    } else {
      expect(h.top).toBeGreaterThan(f.top);
      expect(h.left).toBe(f.left);
    }
    expect(await fitsWidth(page)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`bug-${width}.png`), fullPage: true });
  }
  await followUp.getByLabel('Penyebab lolos (wajib)').selectOption('outside_qa_scope');
  await followUp.getByRole('button', { name: 'Simpan tindak lanjut' }).click();
  await expect(followUp.getByText('Lengkap', { exact: true })).toBeVisible();
  await productionBug.reload();
  expect(productionBug.escapeCause).toBe('outside_qa_scope');
  await productionBug.update({ escapeCause: null });
});

test('the triage panel shares the edges of the Bug page', async ({ page }, testInfo) => {
  await login(page);
  await page.goto(`/work/bugs/${triageBug.id}`);
  const triage = await box(page.locator('[aria-labelledby="bug-triage-title"]'));
  const info = await box(page.getByRole('complementary', { name: 'Info Bug' }));
  const what = await box(page.locator('[aria-labelledby="bug-what"]'));
  expect([triage.left, triage.right]).toEqual([what.left, info.right]);
  await expect(page.locator('[aria-labelledby="bug-history"]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('triage.png'), fullPage: true });
});

test('a long Subtask title keeps its width and late work is a group of its own', async ({
  page,
}, testInfo) => {
  await login(page);
  await page.goto('/leader-hub?tab=timeline');
  await page.getByRole('button', { name: `Lihat kerjaan ${fixture.dev.name}` }).click();
  const dialog = page.getByRole('dialog');
  const late = dialog.getByRole('region', { name: /^Subtask lewat tenggat \(\d+\)$/ });
  const planned = dialog.getByRole('region', { name: /^Subtask terjadwal \(\d+\)$/ });
  await expect(planned).toContainText('[BE] Laporan refund bulanan');
  await expect(planned).not.toContainText(longSubtask.title);

  const widths = testInfo.project.name === 'desktop-chromium' ? [1680, 768] : [390];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const title = late.getByRole('button', { name: longSubtask.title });
    const { left, right, height } = await box(title);
    expect(right - left, `${width}`).toBeGreaterThan(250);
    expect(height, `${width}`).toBeLessThanOrEqual(62);
    if (width >= 640) {
      const badges = await late.getByText('Belum Dikerjakan').all();
      const lefts = new Set<number>();
      for (const badge of badges) lefts.add((await box(badge)).left);
      expect(lefts.size).toBe(1);
    }
    expect(await fitsWidth(page)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`dialog-${width}.png`) });
  }
});
