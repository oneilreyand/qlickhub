import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import {
  LeaderBlockerBoardSchema,
  LeaderFeatureDetailSchema,
  LeaderQualityBoardSchema,
  LeaderTeamReportSchema,
  LeaderWorkloadSchema,
} from '@qlick/contracts';
import {
  BugModel,
  RequirementModel,
  TaskActivityModel,
  TaskBlockerModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';

/**
 * LEADER-PIPELINE-HUB P8–P12 (AC-8.1, AC-9.1, AC-10.1, AC-11.1, AC-12.1, target E4): each Leader
 * Hub tab in a real browser shows what its endpoint returns, the Feature detail opens from
 * Ikhtisar, the page fits a phone, and a Developer is refused by every new endpoint.
 */
const password = 'LeaderHubE2e123!';
let ws: WorkspaceModel;
let lead: UserModel;
let dev: UserModel;
let feature: TaskModel;
const featureTitle = `Refund otomatis E2E ${Date.now()}`;
const blockerText = `Menunggu akses sandbox bank ${process.pid}`;

test.beforeAll(async () => {
  const stamp = `${Date.now()}-${process.pid}`;
  const passwordHash = await bcrypt.hash(password, 10);
  const person = (key: string, role: 'admin' | 'dev' | 'qa') =>
    UserModel.create({
      email: `leader-${key}-${stamp}@example.test`,
      name: `Leader E2E ${key}`,
      role,
      passwordHash,
      onboardingCompletedAt: new Date(),
    });
  lead = await person('owner', 'admin');
  dev = await person('dev', 'dev');
  const qa = await person('qa', 'qa');
  ws = await WorkspaceModel.create({
    name: `Leader E2E ${stamp}`,
    slug: `leader-e2e-${stamp}`,
    ownerId: lead.id,
  });
  await WorkspaceMemberModel.bulkCreate([
    { workspaceId: ws.id, userId: lead.id, role: 'owner' },
    { workspaceId: ws.id, userId: dev.id, role: 'dev' },
    { workspaceId: ws.id, userId: qa.id, role: 'qa' },
  ]);

  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  feature = await TaskModel.create({
    workspaceId: ws.id,
    title: featureTitle,
    status: 'in_progress',
    priority: 'high',
    reporterId: lead.id,
    startDate: day(-10),
    dueDate: day(10),
  } as never);
  const subtask = (title: string, status: string, extra: Record<string, unknown> = {}) =>
    TaskModel.create({
      workspaceId: ws.id,
      parentTaskId: feature.id,
      deliveryArea: 'backend',
      title,
      status,
      priority: 'medium',
      reporterId: lead.id,
      assigneeId: dev.id,
      effort: 'm',
      startDate: day(-2),
      dueDate: day(4),
      ...extra,
    } as never);
  const blocked = await subtask('API refund', 'in_progress');
  const done = await subtask('Webhook status refund', 'done', { completedAt: new Date() });
  await TaskActivityModel.create({
    workspaceId: ws.id,
    taskId: done.id,
    actorId: dev.id,
    action: 'subtask.status_updated',
    metadataJson: { changes: { status: { old: 'in_progress', new: 'done' } } },
  });
  await TaskBlockerModel.create({
    workspaceId: ws.id,
    taskId: blocked.id,
    category: 'external',
    description: blockerText,
    picUserId: dev.id,
    openedBy: dev.id,
  });
  const requirement = await RequirementModel.create({
    workspaceId: ws.id,
    code: `REQ-LEADER-${stamp}`,
    title: 'Refund',
    createdBy: lead.id,
  } as never);
  await BugModel.create({
    workspaceId: ws.id,
    featureTaskId: feature.id,
    requirementId: requirement.id,
    assigneeId: dev.id,
    title: 'Nominal refund salah',
    severity: 'high',
    status: 'open',
    environment: 'staging',
    reproductionDetails: 'Refund sebagian',
    createdBy: qa.id,
  } as never);
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/(work|leader-hub)/);
}

/** Matches the end of the API path: the dev server also serves sources with similar names. */
const waitData = async <T>(page: Page, path: string, parse: (value: unknown) => T) => {
  const response = await page.waitForResponse(
    (res) => new URL(res.url()).pathname.endsWith(path) && res.request().method() === 'GET',
  );
  expect(response.status()).toBe(200);
  return parse(((await response.json()) as { data: unknown }).data);
};

const openTab = async <T>(page: Page, tab: string, path: string, parse: (value: unknown) => T) => {
  const data = waitData(page, path, parse);
  await page.goto(`/leader-hub?tab=${tab}`);
  return data;
};

const noHorizontalOverflow = async (page: Page) => {
  const [scroll, width] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(width);
};

test('AC-8.1 AC-9.1 AC-10.1 AC-11.1: every Leader Hub tab shows its endpoint data', async ({
  page,
}, testInfo) => {
  await login(page, lead.email);

  const workload = await openTab(page, 'timeline', '/leader/workload', (v) =>
    LeaderWorkloadSchema.parse(v),
  );
  const devRow = workload.members.find((member) => member.userId === dev.id);
  expect(devRow).toBeTruthy();
  // A table row on desktop, a card on a phone: the name, this week's percent, and the reason.
  await expect(page.getByRole('button', { name: `Lihat kerjaan ${devRow!.name}` })).toBeVisible();
  const developers = page.getByRole('region', { name: 'Developer' });
  await expect(developers).toContainText(`${devRow!.weeks[0].percent}%`);
  await expect(developers).toContainText(devRow!.status.message);
  await noHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('leader-workload.png'), fullPage: true });

  const blockers = await openTab(page, 'blockers', '/leader/blockers', (v) =>
    LeaderBlockerBoardSchema.parse(v),
  );
  expect(blockers.open.some((item) => item.description === blockerText)).toBe(true);
  await expect(page.getByText(blockerText).first()).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('leader-blockers.png'), fullPage: true });

  const quality = await openTab(page, 'quality', '/leader/quality-board', (v) =>
    LeaderQualityBoardSchema.parse(v),
  );
  const row = quality.features.find((item) => item.featureId === feature.id);
  expect(row).toMatchObject({ stagingBugs: 1, productionBugs: 0 });
  await expect(page.getByRole('heading', { name: 'Kualitas' })).toBeVisible();
  await expect(page.getByText('Bug di staging', { exact: true }).locator('..')).toContainText(
    String(quality.stagingBugs),
  );
  await expect(page.getByRole('button', { name: featureTitle })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('leader-quality.png'), fullPage: true });

  const report = await openTab(page, 'digest', '/leader/team-report', (v) =>
    LeaderTeamReportSchema.parse(v),
  );
  expect(report.workspaces.map((item) => item.id)).toContain(ws.id);
  expect(report.blockedFeatures.some((item) => item.featureId === feature.id)).toBe(true);
  await expect(page.getByRole('button', { name: /Salin teks/ })).toBeVisible();
  await expect(page.getByText(featureTitle).first()).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('leader-team-report.png'), fullPage: true });
});

test('AC-12.1: the Feature detail opens from Ikhtisar and matches its endpoint', async ({
  page,
}, testInfo) => {
  await login(page, lead.email);
  await page.goto('/leader-hub');
  const detail = waitData(page, `/leader/features/${feature.id}`, (v) =>
    LeaderFeatureDetailSchema.parse(v),
  );
  await page.getByRole('button', { name: featureTitle }).first().click();
  await expect(page).toHaveURL(new RegExp(`/leader-hub/features/${feature.id}$`));
  const data = await detail;
  await expect(page.getByRole('heading', { level: 1, name: featureTitle })).toBeVisible();
  const stages = page.getByRole('region', { name: 'Tahap SDLC' }).getByRole('listitem');
  await expect(stages).toHaveCount(9);
  const table = page.getByRole('table');
  for (const item of data.subtasks) {
    await expect(table.getByText(item.title)).toBeVisible();
  }
  await expect(table.getByRole('row', { name: /API refund/ })).toContainText('Terhambat');
  await expect(page.getByRole('button', { name: `Ping ${dev.name}` })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('leader-feature-detail.png'), fullPage: true });
});

test('a Developer is refused by every Leader Hub endpoint and sees the restricted state', async ({
  page,
}) => {
  await login(page, dev.email);
  await page.goto('/leader-hub');
  await expect(page.getByRole('heading', { name: 'Akses Leader Hub Terbatas' })).toBeVisible();
  const statuses = await page.evaluate(
    async ({ base, featureId }) => {
      const paths = [
        '/leader/workload',
        '/leader/blockers',
        '/leader/quality-board',
        '/leader/team-report',
        `/leader/features/${featureId}`,
      ];
      const results: number[] = [];
      for (const path of paths) {
        results.push((await fetch(`${base}${path}`, { credentials: 'include' })).status);
      }
      return results;
    },
    { base: process.env.VITE_API_URL!, featureId: feature.id },
  );
  expect(statuses).toEqual([403, 403, 403, 403, 403]);
});
