import { expect, test, type Page } from '@playwright/test';
import { TaskModel, UserModel } from '../../../api/src/db/models/index.js';
import { pageContext, pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * READABLE-LABELS (UX-POLISH-AUDIT UXP-4a + UXP-4b) against PostgreSQL: a Developer's Tugas Saya
 * shows Indonesian reasons and labels, the next-action verb on the button, the revision note once,
 * and inline code as a chip.
 */
const note = 'Validasi `POST /checkout` masih menerima total negatif.';
let revisionTitle = '';

test.beforeAll(async () => {
  await seedQaPageWork();
  const po = await UserModel.findOne({ where: { email: pageUsers.po.email } });
  const dev = await UserModel.findOne({ where: { email: pageUsers.dev.email } });
  const feature = await TaskModel.create({
    workspaceId: pageContext.workspaceId,
    title: `E2E Fitur label ${process.pid}`,
    status: 'in_progress',
    priority: 'high',
    reporterId: po!.id,
  });
  revisionTitle = `E2E Revisi checkout ${process.pid}`;
  await TaskModel.create({
    workspaceId: pageContext.workspaceId,
    parentTaskId: feature.id,
    deliveryArea: 'backend',
    title: revisionTitle,
    status: 'changes_requested',
    priority: 'high',
    reviewNotes: note,
    assigneeId: dev!.id,
    reporterId: po!.id,
  });
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
  await page.goto('/my-tasks');
  await expect(page.getByRole('heading', { name: 'Tugas Saya' })).toBeVisible({ timeout: 30_000 });
}

test('Developer Tugas Saya reads in Indonesian with action verbs and no raw codes', async ({
  page,
}, testInfo) => {
  await login(page, pageUsers.dev.email);
  const button = page.getByRole('button', {
    name: new RegExp(`^Tindak Lanjuti Masukan Review: ${revisionTitle}\\.`),
  });
  await expect(button.first()).toBeVisible();

  const main = page.locator('main');
  await expect(main.getByText('Perbaikan diminta; lihat catatan di bawah.').first()).toBeVisible();
  await expect(main.getByText(/Perbaikan diminta: Validasi/)).toHaveCount(0);
  await expect(main.locator('code', { hasText: 'POST /checkout' }).first()).toBeVisible();

  const text = (await main.innerText()).toLowerCase();
  for (const raw of [
    'buka pekerjaan',
    'in progress',
    'in_progress',
    'changes_requested',
    'berstatus',
    'is assigned to you',
  ]) {
    expect(text, `Tugas Saya must not contain "${raw}"`).not.toContain(raw);
  }
  await page.screenshot({ path: testInfo.outputPath('tugas-saya-dev.png'), fullPage: true });
});
