import { expect, test, type Page } from '@playwright/test';
import { TaskModel, UserModel } from '../../../api/src/db/models/index.js';
import { pageContext, pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * READ-ONLY-AFFORDANCE (UX-POLISH-AUDIT UXP-5, F14) against PostgreSQL: on a Feature page a
 * Developer sees viewing actions, not edit actions; the PO keeps Edit/Kelola.
 */
let featureId = '';

test.beforeAll(async () => {
  await seedQaPageWork();
  const po = await UserModel.findOne({ where: { email: pageUsers.po.email } });
  const dev = await UserModel.findOne({ where: { email: pageUsers.dev.email } });
  const feature = await TaskModel.create({
    workspaceId: pageContext.workspaceId,
    title: `E2E Fitur baca saja ${process.pid}`,
    status: 'in_progress',
    priority: 'medium',
    reporterId: po!.id,
  });
  await TaskModel.create({
    workspaceId: pageContext.workspaceId,
    parentTaskId: feature.id,
    deliveryArea: 'backend',
    title: `E2E Subtask baca saja ${process.pid}`,
    status: 'todo',
    priority: 'medium',
    assigneeId: dev!.id,
    reporterId: po!.id,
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

test('Developer sees viewing actions on the Feature page; PO keeps edit actions', async ({
  page,
}, testInfo) => {
  await login(page, pageUsers.dev.email);
  await page.goto(`/work/features/${featureId}?tahap=task`);
  const subtasks = page.getByRole('region', { name: 'Subtask' });
  await expect(subtasks.getByRole('button', { name: /E2E Subtask baca saja/ })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole('button', { name: 'Lihat detail' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit detail' })).toHaveCount(0);
  await expect(subtasks.getByRole('button', { name: '+ Subtask' })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('feature-task-dev.png'), fullPage: true });

  await page.goto(`/work/features/${featureId}?tahap=prd`);
  const requirements = page.getByRole('region', { name: 'Requirement dan Acceptance Criteria' });
  await expect(requirements.getByRole('button', { name: 'Lihat' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(requirements.getByRole('button', { name: 'Kelola' })).toHaveCount(0);

  await page.goto('about:blank');
  await page.context().clearCookies();
  await login(page, pageUsers.po.email);
  await page.goto(`/work/features/${featureId}?tahap=task`);
  await expect(page.getByRole('button', { name: 'Edit detail' })).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('region', { name: 'Subtask' }).getByRole('button', { name: '+ Subtask' }),
  ).toBeVisible();
});
