import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import {
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';

/**
 * UX-OWNER-NAV in a real browser against PostgreSQL: the Owner lands on
 * Leader Hub with menus grouped by scope, keeps Leader Hub in a Workspace where they are only a
 * Developer, moves between Bug and Tiket user under one menu, and a PO keeps Beranda. Screenshots land in `SHOT_DIR` when it is set.
 */
const password = 'OwnerNavE2e123!';
const stamp = `${Date.now()}-${process.pid}`;
let owner: UserModel;
let po: UserModel;
let mixed: UserModel;
let mainWs: WorkspaceModel;
let devWs: WorkspaceModel;

test.beforeAll(async () => {
  const passwordHash = await bcrypt.hash(password, 10);
  const person = (key: string, role: 'owner' | 'po' | 'dev') =>
    UserModel.create({
      email: `ownernav-${key}-${stamp}@example.test`,
      name: `Nav E2E ${key}`,
      role,
      passwordHash,
      onboardingCompletedAt: new Date(),
    });
  owner = await person('owner', 'owner');
  po = await person('po', 'po');
  mixed = await person('mixed', 'dev');
  const lead = await person('lead', 'owner');
  mainWs = await WorkspaceModel.create({
    name: `Nav Utama ${stamp}`,
    slug: `nav-main-${stamp}`,
    ownerId: owner.id,
  });
  devWs = await WorkspaceModel.create({
    name: `Nav Dev ${stamp}`,
    slug: `nav-dev-${stamp}`,
    ownerId: lead.id,
  });
  await WorkspaceMemberModel.bulkCreate([
    { workspaceId: mainWs.id, userId: owner.id, role: 'owner' },
    { workspaceId: mainWs.id, userId: po.id, role: 'po' },
    { workspaceId: mainWs.id, userId: mixed.id, role: 'admin' },
    { workspaceId: devWs.id, userId: lead.id, role: 'owner' },
    { workspaceId: devWs.id, userId: mixed.id, role: 'dev' },
  ]);
});

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
}

async function shot(page: Page, name: string) {
  if (!process.env.SHOT_DIR) return;
  await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, fullPage: false });
}

/** Desktop (≥1024px) always shows the Sidebar; on a phone the same Sidebar opens in a drawer. */
async function openNavigation(page: Page) {
  const visibleNav = page
    .getByRole('navigation', { name: 'Navigasi utama' })
    .filter({ visible: true });
  const isPhone = (page.viewportSize()?.width ?? 1280) < 1024;
  if (isPhone && (await visibleNav.count()) === 0) {
    await page.getByRole('button', { name: 'Buka atau tutup menu seluler' }).click();
  }
  await expect(visibleNav).toHaveCount(1);
  return visibleNav;
}

test('Owner lands on Leader Hub with menus grouped by scope (UX-OWNER-NAV AC-1, AC-3)', async ({
  page,
}, testInfo) => {
  await login(page, owner.email);
  // The first page load also waits for the dev server to compile the route chunks.
  await expect(page).toHaveURL(/\/leader-hub/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: /Leader Hub/, level: 1 })).toBeVisible();

  const nav = await openNavigation(page);
  await expect(nav.getByText('Workspace ini')).toBeVisible();
  await expect(nav.getByText('Semua workspace')).toBeVisible();
  await expect(nav.getByText('Kelola')).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Beranda' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Tiket User' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Leader Hub' })).toBeVisible();
  await shot(page, `owner-leader-hub-${testInfo.project.name}`);
});

test('Bug & Tiket covers bugs and user tickets under one menu (AC-4)', async ({
  page,
}, testInfo) => {
  await login(page, owner.email);
  await expect(page).toHaveURL(/\/leader-hub/, { timeout: 30_000 });
  await page.goto('/bugs');
  const switcher = page.getByRole('tablist', { name: 'Bagian Bug & Tiket' });
  await expect(switcher.getByRole('tab', { name: 'Bug' })).toHaveAttribute('aria-selected', 'true');
  await shot(page, `owner-bugs-${testInfo.project.name}`);

  await switcher.getByRole('tab', { name: 'Tiket user' }).click();
  await expect(page).toHaveURL(/\/tickets/);
  await expect(page.getByRole('heading', { name: 'Tiket user' })).toBeVisible();
  const nav = await openNavigation(page);
  await expect(nav.getByRole('link', { name: 'Bug & Tiket' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await shot(page, `owner-tickets-${testInfo.project.name}`);
});

test('Leader Hub stays for an Admin who switches to a Workspace where they are a Developer (AC-2)', async ({
  page,
}) => {
  await login(page, mixed.email);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
  const before = await openNavigation(page);
  await before
    .page()
    .getByRole('button', { name: 'Ganti workspace' })
    .filter({ visible: true })
    .click();
  await page.getByRole('button', { name: devWs.name }).filter({ visible: true }).click();

  const nav = await openNavigation(page);
  await expect(nav.getByRole('link', { name: 'Leader Hub' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Beranda' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Pengaturan Workspace' })).toHaveCount(0);
});

test('PO keeps Beranda and Task Hub (AC-3)', async ({ page }, testInfo) => {
  await login(page, po.email);
  await expect(page).toHaveURL(/\/work/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Beranda', level: 1 })).toBeVisible();
  await shot(page, `po-beranda-${testInfo.project.name}`);

  await page.goto('/work?tab=tasks');
  await expect(page.getByRole('heading', { name: 'Task Hub', level: 1 })).toBeVisible();
  await shot(page, `po-task-hub-${testInfo.project.name}`);
});
