import { expect, test, type Page } from '@playwright/test';
import {
  BugModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  TaskDocumentModel,
  TaskModel,
  UserModel,
} from '../../../api/src/db/models/index.js';
import { pageContext, pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * FEATURE-PAGE-SIGNALS (UX-POLISH-AUDIT UXP-6) against PostgreSQL: the Feature Task summary shows
 * each subtask's status (F7) and the stepper keeps a draft Brief visible (F8).
 */
let featureId = '';
const subtaskTitle = `E2E Subtask berstatus ${process.pid}`;

test.beforeAll(async () => {
  await seedQaPageWork();
  const po = await UserModel.findOne({ where: { email: pageUsers.po.email } });
  const dev = await UserModel.findOne({ where: { email: pageUsers.dev.email } });
  const workspaceId = pageContext.workspaceId;
  const feature = await TaskModel.create({
    workspaceId,
    title: `E2E Fitur sinyal ${process.pid}`,
    status: 'in_progress',
    priority: 'medium',
    reporterId: po!.id,
  });
  await TaskModel.create({
    workspaceId,
    parentTaskId: feature.id,
    deliveryArea: 'backend',
    title: subtaskTitle,
    status: 'in_review',
    priority: 'medium',
    assigneeId: dev!.id,
    reporterId: po!.id,
  });
  const brief = await QaDocumentModel.create({
    workspaceId,
    title: 'Brief draf sinyal',
    docType: 'product_brief',
    status: 'draft',
    createdBy: po!.id,
    ownerId: po!.id,
    currentVersion: 1,
  });
  await QaDocumentVersionModel.create({
    workspaceId,
    documentId: brief.id,
    version: 1,
    title: brief.title,
    contentMarkdown: 'Draf.',
    createdBy: po!.id,
  });
  await TaskDocumentModel.create({
    workspaceId,
    taskId: feature.id,
    documentId: brief.id,
    linkType: 'primary_prd',
    linkedBy: po!.id,
  });
  featureId = feature.id;
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
}

test('Feature page shows subtask status and a draft Brief note', async ({ page }, testInfo) => {
  await login(page, pageUsers.po.email);
  await page.goto(`/work/features/${featureId}?tahap=task`);
  const row = page
    .getByRole('region', { name: 'Subtask' })
    .getByRole('button', { name: new RegExp(subtaskTitle) });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(row.getByText('Dalam Review')).toBeVisible();
  const prdStep = page
    .getByRole('navigation', { name: 'Tahap Feature' })
    .getByRole('button', { name: /PRD/ });
  await expect(prdStep.getByText(/^Brief masih Draft/)).toBeVisible();
  // PRD is not ticked while the Brief is a draft: it shows its number.
  await expect(prdStep).toContainText('2');
  await page.screenshot({ path: testInfo.outputPath('feature-signals.png'), fullPage: true });
});

test('Task stage shows unfinished Feature Bugs and opens the Bug tab', async ({
  page,
}, testInfo) => {
  const bug = await BugModel.findByPk(pageContext.bugId);
  await login(page, pageUsers.po.email);
  await page.goto(`/work/features/${bug!.featureTaskId}?tahap=task`);
  const aktivitasBugTab = page.getByRole('tab', { name: /Aktivitas & Bug/ });
  await expect(aktivitasBugTab.getByText('1')).toBeVisible({ timeout: 30_000 });
  await aktivitasBugTab.click();
  const card = page.getByRole('complementary', { name: 'Bug Feature' });
  await expect(card.getByText('1 Bug belum selesai')).toBeVisible({ timeout: 30_000 });
  await expect(card.getByText('1 kritis/tinggi — menahan rilis')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('feature-bug-rail.png'), fullPage: true });
  await card.getByRole('button', { name: 'Lihat Bug' }).click();
  await expect(page.getByText(bug!.title).first()).toBeVisible();
});
