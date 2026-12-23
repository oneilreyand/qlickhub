import { expect, test, type Page } from '@playwright/test';
import { AuthSessionModel, UserModel } from '../../../api/src/db/models/index.js';
import { pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

// SESSION-CHECK-RESILIENCE: trouble reaching the API keeps the person signed in; an ended session
// goes to the login page with its reason.
test.beforeAll(async () => {
  await seedQaPageWork();
});

async function login(page: Page) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(pageUsers.qa.email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
}

const session = '**/v1/auth/session';

for (const [name, block, text] of [
  [
    'the connection drops',
    (page: Page) => page.route(session, (route) => route.abort('connectionfailed')),
    'Sambungan ke server terganggu. Periksa koneksi Anda, lalu coba lagi.',
  ],
  [
    'the server has trouble',
    (page: Page) =>
      page.route(session, (route) =>
        route.fulfill({ status: 500, json: { code: 'INTERNAL_SERVER_ERROR' } }),
      ),
    'Terjadi gangguan pada layanan. Coba lagi beberapa saat.',
  ],
] as const) {
  test(`stays signed in with a retry when ${name} while a page opens`, async ({ page }) => {
    await login(page);
    await block(page);
    await page.goto('/my-tasks');
    await expect(page.getByRole('heading', { name: 'Sesi belum bisa diperiksa' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(text)).toBeVisible();
    await expect(page).toHaveURL(/\/my-tasks$/);

    await page.unroute(session);
    await page.getByRole('button', { name: 'Coba Lagi' }).click();
    await expect(page.getByRole('heading', { name: 'Tugas Saya' })).toBeVisible({
      timeout: 30_000,
    });
  });
}

test('an ended session goes to the login page and says so', async ({ page }) => {
  await login(page);
  const user = await UserModel.findOne({ where: { email: pageUsers.qa.email } });
  await AuthSessionModel.update(
    { expiresAt: new Date(Date.now() - 60_000) },
    { where: { userId: user!.id } },
  );
  await page.goto('/my-tasks');
  await expect(page).toHaveURL(/\/login\?reason=session_expired$/, { timeout: 30_000 });
  await expect(page.getByText('Sesi Berakhir')).toBeVisible();
});
