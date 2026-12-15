import { expect, test, type Page } from '@playwright/test';
import { TaskActivityModel, TaskModel, UserModel } from '../../../api/src/db/models/index.js';
import { pageContext, pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * QA-REMIND-PO (UX-POLISH-AUDIT UXP-3, QA-DESK-SIMPLIFY AC-6.1) against PostgreSQL: on a Feature
 * whose Brief is not approved (no readiness baseline), the assigned QA reminds the PO once; a
 * second reminder the same day is refused with the API message and no global countdown.
 */
let featureId = '';
let qaSubtaskId = '';

test.beforeAll(async () => {
  await seedQaPageWork();
  const po = await UserModel.findOne({ where: { email: pageUsers.po.email } });
  const qa = await UserModel.findOne({ where: { email: pageUsers.qa.email } });
  const feature = await TaskModel.create({
    workspaceId: pageContext.workspaceId,
    title: `E2E Fitur tanpa Brief ${process.pid}`,
    status: 'todo',
    priority: 'high',
    reporterId: po!.id,
  });
  const qaSubtask = await TaskModel.create({
    workspaceId: pageContext.workspaceId,
    parentTaskId: feature.id,
    deliveryArea: 'qa',
    title: `E2E Uji tanpa Brief ${process.pid}`,
    status: 'todo',
    priority: 'high',
    assigneeId: qa!.id,
    reporterId: po!.id,
  });
  featureId = feature.id;
  qaSubtaskId = qaSubtask.id;
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/work/, { timeout: 60_000 });
}

test('QA reminds the PO once per day from the QA work page (AC-1, AC-2)', async ({
  page,
}, testInfo) => {
  await login(page, pageUsers.qa.email);
  await page.goto(`/work/subtasks/${qaSubtaskId}`);

  const banner = page.getByRole('region', { name: 'Brief Produk belum disetujui' });
  await expect(banner).toBeVisible({ timeout: 30_000 });
  await banner.getByRole('button', { name: 'Ingatkan PO' }).click();
  await expect(banner.getByRole('status')).toHaveText(/PO sudah diingatkan/);
  await expect(banner.getByRole('button', { name: 'Ingatkan PO' })).toBeDisabled();
  if (process.env.SHOT_DIR) {
    await page.screenshot({
      path: `${process.env.SHOT_DIR}/remind-po-${testInfo.project.name}.png`,
    });
  }
  await expect
    .poll(() =>
      TaskActivityModel.count({ where: { taskId: featureId, action: 'feature_po_reminded' } }),
    )
    .toBe(1);

  await page.reload();
  await banner.getByRole('button', { name: 'Ingatkan PO' }).click();
  await expect(banner.getByRole('alert')).toHaveText(/sudah dikirim dalam 24 jam terakhir/);
  await expect(page.getByText(/Batas permintaan/)).toHaveCount(0);
  expect(
    await TaskActivityModel.count({ where: { taskId: featureId, action: 'feature_po_reminded' } }),
  ).toBe(1);
});
