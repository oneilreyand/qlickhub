import { expect, test, type Page } from '@playwright/test';
import {
  pageContext,
  pagePassword,
  pageTitles,
  pageUsers,
  seedMovedDraft,
  seedQaPageWork,
} from '../support/qaPageWorkSeed';

// QA-TEST-CASE-EDIT-SYNC: the Test Case list and the readiness gate on the QA work page stay in
// step after add / delete, and an active Test Case can be edited from the web.
test.beforeAll(async () => {
  await seedQaPageWork();
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
}

test('A: a new Test Case shows in the list and the gate without a reload, and deleting it updates the gate', async ({
  page,
}) => {
  await login(page, pageUsers.qa.email);
  await page.goto(`/work/subtasks/${pageContext.importQaSubtaskId}`);
  await expect(page.getByText('Belum ada Test Case untuk requirement ini.')).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole('button', { name: '+ Test Case' }).first().click();
  await expect(page).toHaveURL(/\/tests\/cases\/new\?subtaskId=/);
  const title = `E2E sinkron ${Date.now()}`;
  await page.getByLabel('Judul').fill(title);
  await page
    .getByRole('button', { name: new RegExp(`^${pageContext.importRequirementCode} `) })
    .first()
    .click();
  await page.getByRole('button', { name: 'Simpan Test Case' }).click();

  await expect(page).toHaveURL(new RegExp(`/work/subtasks/${pageContext.importQaSubtaskId}$`));
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText(/Seluruh 1 Requirement tertaut telah dicakup/)).toBeVisible();

  await page.getByRole('button', { name: `Hapus Test Case ${title}` }).click();
  await page.getByRole('button', { name: 'Hapus Test Case', exact: true }).click();
  await expect(page.getByRole('button', { name: title, exact: true })).toHaveCount(0);
  await expect(page.getByText(/0\/1 Requirement tertaut telah dicakup/)).toBeVisible({
    timeout: 10_000,
  });
});

test('B: QA edits an active Test Case that has no runs; the Acceptance Criteria stay read-only', async ({
  page,
}) => {
  await login(page, pageUsers.qa.email);
  await page.goto(`/work/subtasks/${pageContext.testQaSubtaskId}`);
  await expect(page.getByText(pageTitles.activeCase)).toBeVisible({ timeout: 30_000 });
  // The list row names the mapped AC (the client used to drop the `acceptanceCriterionMappings`
  // wrapper, so this stayed empty).
  await expect(page.getByText(/· AC-1/).first()).toBeVisible();

  await page.getByRole('button', { name: `Ubah Test Case ${pageTitles.activeCase}` }).click();
  await expect(page).toHaveURL(
    new RegExp(`/tests/cases/${pageContext.activeCaseId}/edit\\?subtaskId=`),
  );
  await expect(page.getByRole('heading', { name: 'Ubah Test Case' })).toBeVisible();
  await expect(page.getByLabel('Judul')).toHaveValue(pageTitles.activeCase);
  // Mapped AC is shown selected and cannot be toggled on an active revision.
  const mapped = page.getByRole('button', { pressed: true }).filter({ hasText: 'AC-' }).first();
  await expect(mapped).toBeDisabled();

  const renamed = `${pageTitles.activeCase} (diubah)`;
  await page.getByLabel('Judul').fill(renamed);
  await page.getByRole('button', { name: 'Simpan perubahan' }).click();

  await expect(page).toHaveURL(new RegExp(`/work/subtasks/${pageContext.testQaSubtaskId}$`));
  await expect(page.getByRole('button', { name: renamed, exact: true })).toBeVisible({
    timeout: 10_000,
  });
});

test('C: opening the run page directly still names the Bug recipient', async ({ page }) => {
  await login(page, pageUsers.qa.email);
  // Straight to the run page: the QA work page (which used to load the member list) is skipped.
  await page.goto(
    `/tests/cases/${pageContext.activeCaseId}/run?subtaskId=${pageContext.testQaSubtaskId}`,
  );
  await page.getByRole('button', { name: 'Gagal', exact: true }).click();
  await page.getByLabel(/Hasil aktual/).fill('E2E: hasil tidak sesuai');
  await page
    .getByLabel('Tautan bukti (mis. rekaman Loom)')
    .fill('https://www.loom.com/share/e2esyncedit123456');
  await page.getByRole('button', { name: 'Tambah tautan' }).click();
  await page.getByRole('button', { name: 'Simpan hasil' }).click();

  const recipient = page.getByLabel('Developer penerima');
  await expect(recipient).toBeVisible({ timeout: 15_000 });
  await expect(recipient.locator('option', { hasText: pageUsers.dev.name })).toHaveCount(1);
  await expect(recipient.locator('option', { hasText: /^Developer$/ })).toHaveCount(0);
});

test('D: QA completes a draft that has no AC yet, then activates it (TEST-CASE-DRAFT-AC)', async ({
  page,
}) => {
  await seedMovedDraft();
  await login(page, pageUsers.qa.email);
  await page.goto(`/work/subtasks/${pageContext.prepareQaSubtaskId}`);
  const title = pageTitles.movedDraftCase;
  const activate = page.getByRole('button', { name: `Aktifkan Test Case ${title}` });
  await expect(page.getByText(/Pilih AC yang diuji lewat Ubah/)).toBeVisible({ timeout: 30_000 });
  await expect(activate).toBeDisabled();

  await page.getByRole('button', { name: `Ubah Test Case ${title}` }).click();
  await expect(page.getByLabel('Catatan')).toHaveValue(/Given harga naik/);
  await page.getByRole('button', { name: 'Simpan perubahan' }).click();
  await expect(page.getByText('Pilih minimal satu AC yang diuji.')).toBeVisible();
  await page.getByRole('button', { name: / AC-1$/ }).click();
  await page.getByLabel('Hasil yang diharapkan').fill('Modal peringatan tampil');
  await page.getByRole('button', { name: 'Simpan perubahan' }).click();

  await expect(page).toHaveURL(new RegExp(`/work/subtasks/${pageContext.prepareQaSubtaskId}$`));
  await expect(page.getByText(/Pilih AC yang diuji lewat Ubah/)).toHaveCount(0);
  await activate.click();
  await expect(page.getByText('Test Case diaktifkan dan siap dijalankan')).toBeVisible();

  // The active revision keeps the AC and the new definition; the AC is locked from here on.
  await page.getByRole('button', { name: `Ubah Test Case ${title}` }).click();
  await expect(page.getByRole('button', { name: / AC-1$/, pressed: true })).toBeDisabled();
  await expect(page.getByLabel('Hasil yang diharapkan')).toHaveValue('Modal peringatan tampil');
});
