import { expect, test, type Page } from '@playwright/test';
import { BugWithContextSchema } from '@qlick/contracts';
import { seedBugSources } from '../support/bugSourcesSeed';

let fixture: Awaited<ReturnType<typeof seedBugSources>>;
test.beforeAll(async () => {
  fixture = await seedBugSources();
});

const api = () => process.env.VITE_API_URL!;

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(fixture.password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/work/);
}

test('Developer logs a finding from the Subtask page and it waits for triage (BUG-SOURCES AC-2.1, AC-4.2)', async ({
  page,
}, testInfo) => {
  const title = `Nominal refund dibulatkan ${testInfo.project.name}`;
  await login(page, fixture.dev.email);
  await page.goto(`/work/subtasks/${fixture.subtask.id}`);

  const panel = page.locator('[aria-labelledby="report-bug-title"]');
  await expect(panel.getByText('Belum ada bug yang kamu catat di Feature ini.')).toBeVisible();
  await panel.getByRole('button', { name: 'Catat bug' }).click();

  const form = page.getByRole('form', { name: 'Catat bug' });
  await expect(form.getByText('Feature: Refund pesanan')).toBeVisible();
  await form.getByLabel('Judul').fill(title);
  await form.getByLabel('Langkah reproduksi').fill('Refund Rp 10.500 lalu buka struk.');
  await form.getByLabel('Environment').selectOption('staging');
  await form.getByLabel('Perkiraan severity').selectOption('high');
  await testInfo.attach('report-bug-form', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
  await form.getByRole('button', { name: 'Kirim ke triase' }).click();

  await expect(page.getByText('Bug dicatat dan menunggu triase QA.')).toBeVisible();
  const row = panel.getByRole('button', { name: new RegExp(title) });
  await expect(row).toBeVisible();
  await expect(row.getByText('Perlu Triase')).toBeVisible();
  await testInfo.attach('report-bug-listed', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });

  // Persisted through the authenticated API, not browser state.
  const response = await page.request.get(
    `${api()}/workspaces/${fixture.workspace.id}/bugs?featureTaskId=${fixture.feature.id}&source=dev_finding`,
  );
  expect(response.status()).toBe(200);
  const bugs = BugWithContextSchema.array().parse((await response.json()).bugs);
  const saved = bugs.find((bug) => bug.title === title);
  expect(saved).toBeDefined();
  expect(saved!.status).toBe('needs_triage');
  expect(saved!.source).toBe('dev_finding');
  expect(saved!.environment).toBe('staging');
  expect(saved!.assigneeId).toBeNull();
  expect(saved!.createdBy).toBe(fixture.dev.id);

  // The success snackbar sits over the bottom of a phone screen; dismiss it like a user would.
  await page.getByRole('button', { name: 'Tutup notifikasi' }).click();
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/work/bugs/${saved!.id}`));
  await expect(page.getByText('Perlu Triase').first()).toBeVisible();
});
