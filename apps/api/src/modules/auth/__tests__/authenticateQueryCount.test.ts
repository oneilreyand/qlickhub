import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { captureSql } from '../../../db/__tests__/captureSql.js';
import { sequelize } from '../../../db/sequelize.js';
import { AuthSessionModel, UserModel } from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../jwt.js';
import { sessionManager } from '../sessionManager.js';

describe('Single-query authenticate & /v1/auth/session (AUTH-SINGLE-QUERY)', () => {
  let appServer: Server;
  let baseUrl: string;
  let activeUser: UserModel;
  let deletedUser: UserModel;
  let roleChangedUser: UserModel;

  async function issueCookie(user: UserModel, roleOverride?: UserModel['role']) {
    const sessionId = await sessionManager.createSession(
      user.id,
      'AuthSingleQueryTest',
      '127.0.0.1',
    );
    const token = signToken({
      userId: user.id,
      email: user.email,
      role: roleOverride ?? user.role,
      sessionId,
    });
    return { sessionId, cookie: `${accessTokenCookieName}=${token}` };
  }

  before(async () => {
    await sequelize.authenticate();
    const app = createApp();
    await new Promise<void>((resolve) => {
      appServer = app.listen(0, () => {
        const address = appServer.address();
        if (typeof address === 'object' && address) {
          baseUrl = `http://localhost:${address.port}/v1`;
        }
        resolve();
      });
    });

    const stamp = `${Date.now()}_${process.pid}`;
    activeUser = await UserModel.create({
      email: `auth_single_active_${stamp}@example.com`,
      name: 'Active User',
      role: 'qa',
      passwordHash: 'hashed_pw',
      passwordResetToken: 'secret-reset-token',
    });
    deletedUser = await UserModel.create({
      email: `auth_single_deleted_${stamp}@example.com`,
      name: 'Deleted User',
      role: 'dev',
      passwordHash: 'hashed_pw',
    });
    roleChangedUser = await UserModel.create({
      email: `auth_single_role_${stamp}@example.com`,
      name: 'Role Changed User',
      role: 'po',
      passwordHash: 'hashed_pw',
    });
  });

  after(async () => {
    if (appServer) {
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
  });

  test('GET /v1/auth/session executes exactly one SELECT query and omits secret user columns', async () => {
    const { cookie } = await issueCookie(activeUser);

    const { result: res, statements } = await captureSql(() =>
      fetch(`${baseUrl}/auth/session`, { headers: { Cookie: cookie } }),
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as { data: { user: Record<string, unknown> } };
    assert.equal(body.data.user.id, activeUser.id);
    assert.equal(body.data.user.email, activeUser.email);
    assert.equal(body.data.user.role, 'qa');
    assert.equal('passwordHash' in body.data.user, false);
    assert.equal('passwordResetToken' in body.data.user, false);
    assert.equal('passwordResetExpiresAt' in body.data.user, false);

    const selectStatements = statements
      .map((sql) => sql.replace(/^Executing \([^)]*\):\s*/, '').trimStart())
      .filter((sql) => sql.startsWith('SELECT'));
    assert.equal(
      selectStatements.length,
      1,
      `Expected exactly 1 SELECT for /v1/auth/session, got ${selectStatements.length}:\n${selectStatements.join('\n')}`,
    );
    assert.ok(selectStatements[0].includes('LEFT OUTER JOIN "users"'));
    assert.equal(selectStatements[0].includes('password_hash'), false);
    assert.equal(selectStatements[0].includes('password_reset_token'), false);
  });

  test('names revoked and expired sessions, and keeps UNAUTHORIZED for deleted or role-changed users', async () => {
    const revoked = await issueCookie(activeUser);
    await sessionManager.revokeSession(revoked.sessionId, activeUser.id);
    const revokedRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { Cookie: revoked.cookie },
    });
    assert.equal(revokedRes.status, 401);
    const revokedBody = (await revokedRes.json()) as { error: { code: string } };
    assert.equal(revokedBody.error.code, 'SESSION_OVERRIDDEN');

    const expired = await issueCookie(activeUser);
    await AuthSessionModel.update(
      { expiresAt: new Date(Date.now() - 60_000) },
      { where: { id: expired.sessionId } },
    );
    const expiredRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { Cookie: expired.cookie },
    });
    assert.equal(expiredRes.status, 401);
    const expiredBody = (await expiredRes.json()) as { error: { code: string } };
    // SESSION-CHECK-RESILIENCE: the login page explains an ended session.
    assert.equal(expiredBody.error.code, 'SESSION_EXPIRED');

    const deleted = await issueCookie(deletedUser);
    await deletedUser.destroy();
    const deletedRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { Cookie: deleted.cookie },
    });
    assert.equal(deletedRes.status, 401);

    const staleRole = await issueCookie(roleChangedUser, 'dev');
    const staleRoleRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { Cookie: staleRole.cookie },
    });
    assert.equal(staleRoleRes.status, 401);
  });
});
