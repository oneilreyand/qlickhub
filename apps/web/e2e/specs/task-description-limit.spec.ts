import { expect, test, type Page } from '@playwright/test';
import { TaskSchema } from '@qlick/contracts';
import { TaskModel } from '../../../api/src/db/models/index.js';
import { seedFeaturePlanning } from '../support/featurePlanningSeed';

/**
 * TASK-DESCRIPTION-LIMIT P1 against PostgreSQL: a description with a styled diagram, longer than
 * the old 5.000 limit, is saved from the browser; text above the new limit is explained and blocked
 * before the request, on phone, tablet, and desktop.
 */
let fixture: Awaited<ReturnType<typeof seedFeaturePlanning>>;
const api = `http://localhost:${process.env.BROWSER_TEST_API_PORT || 4100}/v1`;

const diagramDescription = [
  '### Diagram Skenario Uji',
  '```mermaid',
  'flowchart TD',
  ...Array.from(
    { length: 120 },
    (_, i) => `  Q${i}["Skenario ${i}:<br>• Langkah — hasil"] --> Q${i + 1}`,
  ),
  '```',
].join('\n');

test.beforeAll(async () => {
  fixture = await seedFeaturePlanning();
});

async function login(page: Page) {
  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Alamat Email').fill(fixture.po.email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(fixture.password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/, { timeout: 60_000 });
}

async function createTask(page: Page, path: string, data: Record<string, unknown>) {
  const response = await page.request.post(
    `${api}/workspaces/${fixture.workspace.id}/tasks${path}`,
    { data },
  );
  expect(response.status()).toBe(201);
  return TaskSchema.parse((await response.json()).data);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]) {
  test(`Feature form saves a long description and explains the limit at ${viewport.width}px (AC-1.1, AC-2.1)`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(viewport);
    await login(page);
    const feature = await createTask(page, '', {
      title: `Batas deskripsi ${viewport.width} ${testInfo.project.name}`,
      description: 'Awal',
    });
    await page.goto(`/work/features/${feature.id}?tahap=task`);
    await page.getByRole('button', { name: /^Edit/ }).first().click();
    const field = page.locator('#task-description');
    await expect(field).toHaveValue('Awal', { timeout: 30_000 });
    const save = page.getByRole('button', { name: 'Simpan', exact: true });

    await field.fill('a'.repeat(20_001));
    await expect(page.getByText('Teks melebihi batas 20.000 karakter.')).toBeVisible();
    await expect(page.getByText('20.001 / 20.000 karakter · kurangi 1')).toBeVisible();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(save).toBeDisabled();
    await expect(page.getByText('Ringkas Deskripsi untuk menyimpan.')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    if (process.env.SHOT_DIR) {
      await save.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `${process.env.SHOT_DIR}/limit-${viewport.width}-${testInfo.project.name}.png`,
      });
    }

    await field.fill(diagramDescription);
    await expect(page.getByText('Teks melebihi batas 20.000 karakter.')).toHaveCount(0);
    await save.click();
    await expect(page.getByText('Task berhasil disimpan')).toBeVisible();
    await expect
      .poll(async () => (await TaskModel.findByPk(feature.id))?.description)
      .toBe(diagramDescription);
  });
}

test('Subtask description editor saves above the old limit (AC-1.1)', async ({
  page,
}, testInfo) => {
  await login(page);
  const feature = await createTask(page, '', { title: `Batas subtask ${testInfo.project.name}` });
  const subtask = await createTask(page, `/${feature.id}/subtasks`, {
    title: `Verifikasi RBAC ${testInfo.project.name}`,
    deliveryArea: 'qa',
    description: 'Awal',
    assigneeId: fixture.qa.id,
  });
  await page.goto(`/work/features/${feature.id}?tahap=task`);
  await page.getByText(subtask.title).first().click();
  await page.getByRole('button', { name: 'Edit Deskripsi' }).click();
  await page.locator('#subtask-description-input').fill(diagramDescription);
  await page.getByRole('button', { name: 'Simpan Deskripsi' }).click();
  await expect
    .poll(async () => (await TaskModel.findByPk(subtask.id))?.description)
    .toBe(diagramDescription);
});
