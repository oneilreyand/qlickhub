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

test('Owner turns a ticket into a Bug, adds a reply, and the Bug shows the complaint (USER-TICKETS AC-3.2, AC-5.1, AC-6.1)', async ({
  page,
  fixture,
}, testInfo) => {
  test.setTimeout(90_000);
  const title = `Refund belum masuk ${testInfo.project.name}`;
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(fixture.owner.email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(fixture.password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });

  const created = await page.request.post(
    `${process.env.VITE_API_URL}/workspaces/${fixture.workspace.id}/tickets`,
    {
      data: {
        title,
        description: 'Refund 3 hari lalu belum masuk rekening.',
        severity: 'high',
        channel: 'email',
        receivedAt: new Date().toISOString(),
        reporterName: 'Rahasia Pelapor',
      },
    },
  );
  expect(created.status()).toBe(201);
  const { number } = TicketDetailSchema.parse((await created.json()).ticket);

  await page.goto(`/tickets/${number}`);
  await expect(page.getByRole('heading', { name: title })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Jadikan bug' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Feature')).toHaveValue('production_fixes');
  await dialog.getByLabel('Developer').selectOption({ label: 'Dewi Developer' });
  await dialog.getByLabel('Scope rilis').selectOption('in_scope');
  await dialog.getByRole('button', { name: 'Buat bug' }).click();

  await expect(page.getByRole('heading', { name: 'Bug tertaut (1)' })).toBeVisible();
  await expect(page.getByText('Dikerjakan').first()).toBeVisible();
  await expect(page.getByText(/Menunggu bug terverifikasi/)).toBeVisible();

  await page.getByLabel('Jenis').selectOption('reply');
  await page.getByLabel('Isi').fill('Sudah kami teruskan ke tim teknis.');
  await page.getByRole('button', { name: 'Simpan catatan' }).click();
  await expect(page.getByText(/menulis balasan ke user: Sudah kami teruskan/)).toBeVisible();
  await testInfo.attach('ticket-with-bug', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });

  await page.getByRole('link', { name: title }).click();
  await expect(page).toHaveURL(/\/work\/bugs\//);
  await expect(page.getByRole('heading', { name: 'Keluhan user (1 tiket)' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText('Refund 3 hari lalu belum masuk rekening.').first()).toBeVisible();
  await expect(page.getByText('Rahasia Pelapor')).toHaveCount(0);
  await testInfo.attach('bug-with-ticket', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
});
