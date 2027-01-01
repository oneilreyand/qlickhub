import { expect, test, type Page } from '@playwright/test';
import { TaskModel } from '../../../api/src/db/models/index.js';
import {
  pageContext,
  pagePassword,
  pageTitles,
  pageUsers,
  seedQaPageWork,
} from '../support/qaPageWorkSeed';

/**
 * SUBTASK-PLANNER-REVIEW against PostgreSQL: a PO returns, approves and reopens Developer work from
 * the Subtask page, and the Developer can hand returned work back to QA (RFA-190, RFA-191).
 */
let subtaskId = '';

test.beforeAll(async () => {
  await seedQaPageWork();
  const subtask = await TaskModel.findOne({
    where: {
      workspaceId: pageContext.workspaceId,
      title: `${pageTitles.testFeature} subtask Developer 1`,
    },
  });
  subtaskId = subtask!.id;
});

async function openAs(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/work/, { timeout: 60_000 });
  await page.goto(`/work/subtasks/${subtaskId}`);
}

const saved = async () => {
  const row = await TaskModel.findByPk(subtaskId);
  return `${row!.status} | ${row!.reviewNotes ?? ''}`;
};

async function shot(page: Page, name: string) {
  if (process.env.SHOT_DIR) {
    await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, fullPage: true });
  }
}

test('PO returns work, the Developer fixes and resends it, PO approves and reopens it', async ({
  browser,
}, testInfo) => {
  const project = testInfo.project.name;
  const note = 'Tolak NIK dengan spasi di depan.';
  // One session per person, as in real use.
  const po = await (await browser.newContext()).newPage();
  const dev = await (await browser.newContext()).newPage();
  await openAs(po, pageUsers.po.email);
  await po.getByRole('button', { name: 'Minta perbaikan' }).click();
  await po.getByLabel(/Yang perlu diperbaiki/).fill(note);
  await shot(po, `review-note-${project}`);
  await po.getByRole('button', { name: 'Kembalikan ke Developer' }).click();
  await expect.poll(saved).toBe(`changes_requested | ${note}`);

  await openAs(dev, pageUsers.dev.email);
  await dev.getByRole('button', { name: 'Mulai perbaikan' }).click();
  await expect.poll(saved).toBe(`in_progress | ${note}`);
  await expect(dev.getByRole('region', { name: 'Catatan peninjau' }).getByText(note)).toBeVisible();
  await shot(dev, `review-fix-${project}`);
  await dev.getByRole('button', { name: 'Kirim ulang ke QA' }).click();
  await expect.poll(saved).toBe(`in_review | ${note}`);
  await expect(dev.getByRole('heading', { name: 'Menunggu review QA' })).toBeVisible();
  await expect(dev.getByRole('button', { name: 'Setujui' })).toHaveCount(0);

  await po.reload();
  await po.getByRole('button', { name: 'Setujui' }).click();
  await shot(po, `review-approve-${project}`);
  await po.getByRole('button', { name: 'Ya, setujui' }).click();
  await expect.poll(saved).toBe(`done | ${note}`);

  await po.getByRole('button', { name: 'Buka kembali' }).click();
  await po.getByLabel(/Alasan dibuka kembali/).fill('Pelaksana perlu diganti');
  await po.getByRole('button', { name: 'Buka kembali Subtask' }).click();
  await expect.poll(saved).toBe('in_progress | Pelaksana perlu diganti');
  await expect(po.getByText('Pelaksana perlu diganti').first()).toBeVisible();
  await shot(po, `review-reopened-${project}`);
  await po.context().close();
  await dev.context().close();
});
