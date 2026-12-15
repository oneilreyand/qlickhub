import { expect, test, type Page } from '@playwright/test';
import { QaTestCycleModel } from '../../../api/src/db/models/index.js';
import { pageContext, pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

/**
 * CONFLICT-MESSAGES (UX-POLISH-AUDIT UXP-2) against PostgreSQL: when saving a Test Result is
 * refused with a real 409 from the API, QA reads why in Indonesian and keeps what they typed.
 */
test.beforeAll(async () => {
  await seedQaPageWork();
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/work/, { timeout: 60_000 });
}

test('a refused save explains the conflict and keeps the typed result (AC-1, AC-2)', async ({
  page,
}) => {
  await login(page, pageUsers.qa.email);
  await page.goto(
    `/tests/cases/${pageContext.activeCaseId}/run?subtaskId=${pageContext.testQaSubtaskId}`,
  );
  await page.getByRole('group', { name: 'Hasil' }).getByRole('button', { name: 'Gagal' }).click();
  const actual = `Total tagihan tidak muncul di modal (${process.pid})`;
  await page.getByLabel(/Hasil aktual/).fill(actual);
  await page.getByLabel(/Tautan bukti/).fill('https://www.loom.com/share/uxp2-conflict-evidence');
  await page.getByRole('button', { name: /Tambah tautan/ }).click();

  // Another QA action closes the Test Cycle between opening the form and saving it.
  await QaTestCycleModel.update(
    { status: 'completed' },
    { where: { qaSubtaskId: pageContext.testQaSubtaskId, status: 'in_progress' } },
  );
  await page.getByRole('button', { name: 'Simpan hasil' }).click();

  await expect(
    page.getByText(/Belum ada siklus uji yang berjalan untuk QA penanggung jawab/),
  ).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText(/telah berubah atau masih digunakan/)).toHaveCount(0);
  await expect(page.getByLabel(/Hasil aktual/)).toHaveValue(actual);
});
