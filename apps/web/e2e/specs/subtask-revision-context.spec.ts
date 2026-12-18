import { expect, test, type Page } from '@playwright/test';
import { TaskCommentModel, TaskModel, UserModel } from '../../../api/src/db/models/index.js';
import {
  pageContext,
  pagePassword,
  pageTitles,
  pageUsers,
  seedQaPageWork,
} from '../support/qaPageWorkSeed';

/**
 * SUBTASK-REVISION-CONTEXT (UX-POLISH-AUDIT UXP-1) against PostgreSQL: a Developer who opens a
 * subtask that QA sent back sees who asked for the fix and why, and can post, edit and delete
 * their own discussion message; every change is read back from the database.
 */
const reviewNote = 'Validasi NIK duplikat belum menolak NIK dengan spasi di depan.';
let subtaskId = '';

test.beforeAll(async () => {
  await seedQaPageWork();
  const qa = await UserModel.findOne({ where: { email: pageUsers.qa.email } });
  const subtask = await TaskModel.findOne({
    where: {
      workspaceId: pageContext.workspaceId,
      title: `${pageTitles.testFeature} subtask Developer 1`,
    },
  });
  await subtask!.update({
    status: 'changes_requested',
    reviewNotes: reviewNote,
    reviewedBy: qa!.id,
  } as never);
  subtaskId = subtask!.id;
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/work/, { timeout: 60_000 });
}

test('Developer reads the QA revision note and manages their own message (AC-1, AC-2)', async ({
  page,
}, testInfo) => {
  await login(page, pageUsers.dev.email);
  await page.goto(`/work/subtasks/${subtaskId}`);

  const banner = page.getByRole('region', { name: `${pageUsers.qa.name} meminta perbaikan` });
  await expect(banner).toBeVisible({ timeout: 30_000 });
  await expect(banner.getByText(reviewNote)).toBeVisible();
  // The discussion box must not scroll the page away from the note when it loads.
  await page.waitForTimeout(800);
  await expect(banner).toBeInViewport();
  // DEV-FLOW-HANDOFF-UI: the current step is the list item, which also names its actor.
  await expect(
    page.getByRole('list', { name: 'Status subtask' }).locator('li[aria-current="step"]'),
  ).toContainText('Perlu perbaikan');
  if (process.env.SHOT_DIR) {
    await page.screenshot({
      path: `${process.env.SHOT_DIR}/revision-${testInfo.project.name}.png`,
    });
  }

  const message = `Sudah saya perbaiki di build ${process.pid}`;
  const input = page.getByPlaceholder(/Tulis pesan untuk tim/);
  await input.fill(message);
  await input.press('Control+Enter');
  await expect(page.getByText(message)).toBeVisible();
  await expect
    .poll(async () => TaskCommentModel.count({ where: { taskId: subtaskId, body: message } }))
    .toBe(1);

  await page.getByRole('button', { name: 'Edit pesan' }).click();
  const edited = `${message} (staging)`;
  const boxes = page.locator('textarea');
  let editor = boxes.first();
  for (let index = 0; index < (await boxes.count()); index += 1) {
    if ((await boxes.nth(index).inputValue()) === message) editor = boxes.nth(index);
  }
  await editor.fill(edited);
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByText(edited)).toBeVisible();
  await expect
    .poll(async () => TaskCommentModel.count({ where: { taskId: subtaskId, body: edited } }))
    .toBe(1);

  await page.getByRole('button', { name: 'Hapus pesan' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Hapus/ }).click();
  await expect
    .poll(async () => {
      // Soft delete (paranoid model): the row stays with deleted_at set.
      const row = await TaskCommentModel.findOne({ where: { taskId: subtaskId }, paranoid: false });
      return Boolean(row?.deletedAt);
    })
    .toBe(true);
});
