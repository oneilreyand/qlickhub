import { expect, test, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import {
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../api/src/db/models/index.js';

/** SIDEBAR-RAIL-CONSISTENT: one Sidebar behaviour on every page, and it never covers the content. */
const password = 'SidebarRailE2e123!';
const stamp = `${Date.now()}-${process.pid}`;
let owner: UserModel;

test.beforeAll(async () => {
  owner = await UserModel.create({
    email: `sidebar-rail-${stamp}@example.test`,
    name: 'Sidebar Rail',
    role: 'owner',
    passwordHash: await bcrypt.hash(password, 10),
    onboardingCompletedAt: new Date(),
  });
  const workspace = await WorkspaceModel.create({
    name: `Rail ${stamp}`,
    slug: `rail-${stamp}`,
    ownerId: owner.id,
  });
  await WorkspaceMemberModel.create({
    workspaceId: workspace.id,
    userId: owner.id,
    role: 'owner',
  });
});

/** Null while a page is still loading, so expect.poll keeps waiting instead of failing at once. */
const edges = (page: Page) =>
  page.evaluate(() => {
    const sidebar = document.querySelector('.app-rail');
    const content = document.querySelector('main');
    if (!sidebar || !content) return null;
    return {
      sidebar: Math.round(sidebar.getBoundingClientRect().right),
      content: Math.round(content.getBoundingClientRect().left),
    };
  });

test('the Sidebar rests at 56px and the page makes room when it opens', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The rail exists only on desktop.');
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Alamat Email').fill(owner.email);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(password);
  await page.getByRole('button', { name: 'Masuk ke Qlick Hub' }).click();
  await expect(page).toHaveURL(/\/leader-hub/, { timeout: 30_000 });

  for (const path of ['/work?tab=tasks', '/my-tasks', '/bugs', '/leader-hub']) {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await page.mouse.move(900, 600);
    await expect.poll(() => edges(page), { message: path }).toEqual({ sidebar: 56, content: 56 });
    await page.mouse.move(28, 400);
    await expect.poll(() => edges(page), { message: path }).toEqual({ sidebar: 240, content: 240 });
  }

  await page.getByRole('button', { name: 'Sematkan sidebar' }).click();
  await page.goto('/work?tab=tasks');
  await page.mouse.move(900, 600);
  await expect.poll(() => edges(page)).toEqual({ sidebar: 240, content: 240 });
});
