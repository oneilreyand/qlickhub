import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import { UserModel, WorkspaceMemberModel, WorkspaceModel } from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/**
 * OWNER-ONLY-ADMIN-ROLE (ADR-053, AUTH-018) over HTTP on PostgreSQL: only the Workspace Owner
 * grants Admin, changes an Admin's role, or removes an Admin. Other role changes by an Admin keep
 * working.
 */
describe('Owner-only Admin role HTTP / PostgreSQL Integration', () => {
  const stamp = Date.now();
  let server: Server;
  let baseUrl: string;
  let ws: WorkspaceModel;
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};

  async function user(key: string) {
    users[key] = await UserModel.create({
      email: `${key}-adminrole-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: `AdminRole ${key}`,
      role: 'dev',
    });
    const sessionId = await sessionManager.createSession(users[key].id, 'AdminRole', '127.0.0.1');
    cookies[key] =
      `${accessTokenCookieName}=${signToken({ userId: users[key].id, email: users[key].email, role: users[key].role, sessionId })}`;
  }

  const call = (actor: string, method: string, path: string, body?: unknown) =>
    fetch(`${baseUrl}${path}`, {
      method,
      headers: { Cookie: cookies[actor], 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const setRole = (actor: string, target: string, role: string) =>
    call(actor, 'PATCH', `/workspaces/${ws.id}/members/${users[target].id}`, { role });
  const roleOf = async (target: string) =>
    (
      await WorkspaceMemberModel.findOne({
        where: { workspaceId: ws.id, userId: users[target].id },
      })
    )?.role;

  before(async () => {
    await sequelize.authenticate();
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (typeof address === 'object' && address) baseUrl = `http://localhost:${address.port}/v1`;
        resolve();
      });
    });
    for (const key of ['lead', 'admin', 'admin2', 'qa', 'po']) await user(key);
    ws = await WorkspaceModel.create({
      name: `AdminRole ${stamp}`,
      slug: `adminrole-${stamp}`,
      ownerId: users.lead.id,
      timezone: 'Asia/Jakarta',
    } as never);
    const join = (u: string, role: 'owner' | 'admin' | 'po' | 'qa') =>
      WorkspaceMemberModel.create({ workspaceId: ws.id, userId: users[u].id, role });
    await join('lead', 'owner');
    await join('admin', 'admin');
    await join('admin2', 'admin');
    await join('qa', 'qa');
    await join('po', 'po');
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('an Admin cannot change another Admin or grant Admin; the Owner can', async () => {
    const demote = await setRole('admin', 'admin2', 'qa');
    assert.strictEqual(demote.status, 403, await demote.clone().text());
    assert.match(await demote.text(), /Hanya Owner Workspace yang bisa mengubah peran Admin/);
    assert.strictEqual(await roleOf('admin2'), 'admin');

    const promote = await setRole('admin', 'qa', 'admin');
    assert.strictEqual(promote.status, 403, await promote.clone().text());
    assert.match(await promote.text(), /Hanya Owner Workspace yang bisa memberi peran Admin/);
    assert.strictEqual(await roleOf('qa'), 'qa');

    // Other changes by an Admin still work.
    const ordinary = await setRole('admin', 'qa', 'po');
    assert.strictEqual(ordinary.status, 200, await ordinary.clone().text());
    assert.strictEqual(await roleOf('qa'), 'po');

    const ownerPromote = await setRole('lead', 'qa', 'admin');
    assert.strictEqual(ownerPromote.status, 200, await ownerPromote.clone().text());
    const ownerDemote = await setRole('lead', 'qa', 'qa');
    assert.strictEqual(ownerDemote.status, 200, await ownerDemote.clone().text());
    assert.strictEqual(await roleOf('qa'), 'qa');
  });

  test('an Admin cannot remove another Admin (existing rule kept)', async () => {
    const removal = await call(
      'admin',
      'DELETE',
      `/workspaces/${ws.id}/members/${users.admin2.id}`,
    );
    assert.strictEqual(removal.status, 403, await removal.clone().text());
    assert.strictEqual(await roleOf('admin2'), 'admin');
  });

  test('an Admin cannot invite someone as Admin; the Owner can', async () => {
    const email = `invited-admin-${stamp}@example.com`;
    const byAdmin = await call('admin', 'POST', `/workspaces/${ws.id}/members`, {
      email,
      role: 'admin',
    });
    assert.strictEqual(byAdmin.status, 403, await byAdmin.clone().text());
    assert.strictEqual(await UserModel.count({ where: { email } }), 0, 'rolled back');

    const asQa = await call('admin', 'POST', `/workspaces/${ws.id}/members`, {
      email: `invited-qa-${stamp}@example.com`,
      role: 'qa',
    });
    assert.strictEqual(asQa.status, 201, await asQa.clone().text());

    const byOwner = await call('lead', 'POST', `/workspaces/${ws.id}/members`, {
      email,
      role: 'admin',
    });
    assert.strictEqual(byOwner.status, 201, await byOwner.clone().text());
  });

  test('CSV import marks Admin rows invalid for an Admin and refuses them on commit', async () => {
    const rows = [
      { email: `csv-admin-${stamp}@example.com`, workspace: ws.slug, role: 'admin' },
      { email: `csv-qa-${stamp}@example.com`, workspace: ws.slug, role: 'qa' },
    ];
    const preview = await call('admin', 'POST', '/me/member-access/import', {
      mode: 'preview',
      rows,
    });
    assert.strictEqual(preview.status, 200, await preview.clone().text());
    const result = (
      (await preview.json()) as {
        data: { rows: Array<{ status: string; errors: string[] }> };
      }
    ).data;
    assert.strictEqual(result.rows[0].status, 'invalid');
    assert.ok(
      result.rows[0].errors.includes('Hanya Owner Workspace yang bisa memberi peran Admin.'),
    );
    assert.strictEqual(result.rows[1].status, 'valid');

    const commit = await call('admin', 'POST', '/me/member-access/import', {
      mode: 'commit',
      rows,
    });
    assert.strictEqual(commit.status, 200, await commit.clone().text());
    assert.strictEqual(
      await UserModel.count({ where: { email: `csv-admin-${stamp}@example.com` } }),
      0,
      'the Admin row is skipped',
    );

    const ownerPreview = await call('lead', 'POST', '/me/member-access/import', {
      mode: 'preview',
      rows: [{ email: `csv-admin2-${stamp}@example.com`, workspace: ws.slug, role: 'admin' }],
    });
    const ownerRows = ((await ownerPreview.json()) as { data: { rows: Array<{ status: string }> } })
      .data.rows;
    assert.strictEqual(ownerRows[0].status, 'valid');
  });
});
