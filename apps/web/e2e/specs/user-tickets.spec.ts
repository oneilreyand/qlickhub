import { expect, test as base } from '@playwright/test';
import { TicketDetailSchema } from '@qlick/contracts';
import { sequelize } from '../../../api/src/db/sequelize';
import { seedTickets } from '../support/ticketsSeed';

// Worker-scoped like subtask-assignee-sync: another spec closes the shared Sequelize pool in its
// afterAll, so this file needs its own worker (and closes the pool when done).
const test = base.extend<{}, { fixture: Awaited<ReturnType<typeof seedTickets>> }>({
  fixture: [
    async ({ browser: _browser }, use) => {
      try {
        await use(await seedTickets());
      } finally {
        await sequelize.close();
      }
    },
    { scope: 'worker' },
  ],
});

test('Support records a ticket and moves it to review; other pages send Support back (USER-TICKETS AC-1.1, AC-2.1, AC-3.1, AC-4.1)', async ({
  page,
  fixture,
}, testInfo) => {
  test.setTimeout(90_000);
  const title = `Saldo tidak muncul ${testInfo.project.name}`;
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(fixture.support.email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(fixture.password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();

  // Support never stays on Task pages (the first dev-server load can be slow).
  await expect(page).toHaveURL(/\/tickets/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Tiket user' })).toBeVisible();
  await page.goto('/work?tab=tasks');
  await expect(page).toHaveURL(/\/tickets/);
  // An unknown page offers the way back to tickets, not the Work Hub Support cannot open.
  await page.goto('/halaman-tidak-ada');
  await page.getByRole('button', { name: 'Kembali ke halaman utama' }).click();
  await expect(page).toHaveURL(/\/tickets/, { timeout: 30_000 });

  await page.getByRole('button', { name: 'Catat tiket' }).first().click();
  const dialog = page.getByRole('dialog');
  // Saving an empty form names the missing fields.
  await dialog.getByRole('button', { name: 'Simpan tiket' }).click();
  await expect(dialog.getByText('Wajib diisi', { exact: true })).toHaveCount(3);
  await dialog.getByLabel('Judul').fill(title);
  await dialog.getByLabel('Uraian keluhan').fill('Setelah top up, saldo tetap 0.');
  await dialog.getByLabel('Kanal').selectOption('whatsapp');
  await dialog.getByLabel('Perkiraan severity').selectOption('high');
  await dialog.getByLabel('Nama pelapor').fill('Budi Santoso');
  await dialog.getByLabel('ID pelanggan (opsional)').fill('CUST-0091');
  await testInfo.attach('ticket-form', { body: await page.screenshot(), contentType: 'image/png' });
  await dialog.getByRole('button', { name: 'Simpan tiket' }).click();

  await expect(page).toHaveURL(/\/tickets\/\d+$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Budi Santoso')).toBeVisible();
  await page.getByRole('button', { name: 'Mulai tinjau' }).click();
  await expect(page.getByText(/mengubah status ke Ditinjau/)).toBeVisible();
  await testInfo.attach('ticket-detail', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });

  const number = Number(page.url().split('/').pop());
  // Closing asks for a reason before the button works.
  await page.getByRole('button', { name: 'Tutup tiket' }).click();
  await expect(page.getByText('Isi alasan untuk menutup tiket.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tutup dengan alasan' })).toBeDisabled();
  await page.getByRole('button', { name: 'Batal' }).click();

  const response = await page.request.get(
    `${process.env.VITE_API_URL}/workspaces/${fixture.workspace.id}/tickets/${number}`,
  );
  expect(response.status()).toBe(200);
  const saved = TicketDetailSchema.parse((await response.json()).ticket);
  expect(saved.status).toBe('in_review');
  expect(saved.reporterName).toBe('Budi Santoso');
  expect(saved.createdBy.id).toBe(fixture.support.id);

  const tasks = await page.request.get(
    `${process.env.VITE_API_URL}/workspaces/${fixture.workspace.id}/tasks`,
  );
  expect(tasks.status()).toBe(403);
});
