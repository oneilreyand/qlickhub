import { expect, test, type Page } from '@playwright/test';
import { pageContext, pagePassword, pageUsers, seedQaPageWork } from '../support/qaPageWorkSeed';

test.beforeAll(async () => {
  await seedQaPageWork();
});

const api = () => `${process.env.VITE_API_URL!}/workspaces/${pageContext.workspaceId}`;

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(pagePassword);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
}

test('a fixed Bug without a Test Result explains why QA cannot retest it and keeps the active Test Cycle', async ({
  browser,
}, testInfo) => {
  const qaPage = await (await browser.newContext()).newPage();
  const devPage = await (await browser.newContext()).newPage();
  await login(qaPage, pageUsers.qa.email);
  await login(devPage, pageUsers.dev.email);

  // The Feature already has an in-progress Test Cycle with a recorded Result (seeded Bug).
  const { bug: seeded } = await (
    await qaPage.request.get(`${api()}/bugs/${pageContext.bugId}`)
  ).json();
  const cycles = async () => {
    const response = await qaPage.request.get(
      `${api()}/qa-test-cycles?featureTaskId=${seeded.featureTaskId}`,
    );
    expect(response.status()).toBe(200);
    const { testCycles } = await response.json();
    return (testCycles as { id: string; status: string }[]).map(({ id, status }) => ({
      id,
      status,
    }));
  };
  const before = await cycles();
  expect(before.map((cycle) => cycle.status)).toEqual(['in_progress']);

  const created = await qaPage.request.post(`${api()}/bugs`, {
    data: {
      featureTaskId: seeded.featureTaskId,
      requirementId: seeded.requirementId,
      assigneeId: seeded.assigneeId,
      title: 'Total pembayaran salah di production',
      severity: 'high',
      scope: 'in_scope',
      source: 'production',
      environment: 'production',
      reproductionDetails: 'Bayar pesanan lalu buka struk.',
    },
  });
  expect(created.status()).toBe(201);
  const { bug } = await created.json();
  const started = await devPage.request.patch(`${api()}/bugs/${bug.id}`, {
    data: { status: 'in_progress' },
  });
  expect(started.status()).toBe(200);
  const resolved = await devPage.request.post(`${api()}/bugs/${bug.id}/resolution-events`, {
    data: { candidateFingerprint: 'commit:fix-total', resolutionNotes: 'Total dihitung ulang.' },
  });
  expect(resolved.status()).toBe(201);

  await qaPage.goto(`/work/bugs/${bug.id}`);
  await expect(qaPage.getByText('Menunggu retest').first()).toBeVisible();
  await expect(qaPage.getByText(/Bug ini tidak berasal dari hasil uji/)).toBeVisible();
  await expect(qaPage.getByRole('button', { name: 'Mulai retest' })).toHaveCount(0);
  await testInfo.attach('bug-without-result', {
    body: await qaPage.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
  expect(await cycles()).toEqual(before);
});
