import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import { sequelize } from '../../../db/sequelize.js';
import { AuthSessionModel, UserModel } from '../../../db/models/index.js';
import { accessTokenCookieName, signToken, verifyToken } from '../jwt.js';
import { SESSION_RENEW_AFTER_MS, sessionManager } from '../sessionManager.js';

describe('Session check: ended session, server trouble, and renewal (SESSION-CHECK-RESILIENCE)', () => {
  let appServer: Server;
  let baseUrl: string;
  let user: UserModel;

  /** A cookie issued `ageMs` ago; `iat` is what jsonwebtoken counts the lifetime from. */
  const cookieToken = (sessionId: string, ageMs = 0) =>
    signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId,
      iat: Math.floor((Date.now() - ageMs) / 1000),
    } as Parameters<typeof signToken>[0]);

  const getSession = (headers: Record<string, string>) =>
    fetch(`${baseUrl}/auth/session`, { headers });
  const withCookie = (token: string) => getSession({ Cookie: `${accessTokenCookieName}=${token}` });
  const errorCode = async (res: Response) =>
    ((await res.json()) as { error?: { code?: string } }).error?.code;

  before(async () => {
    await sequelize.authenticate();
    await new Promise<void>((resolve) => {
      appServer = createApp().listen(0, () => {
        const address = appServer.address();
        if (typeof address === 'object' && address) baseUrl = `http://localhost:${address.port}/v1`;
        resolve();
      });
    });
    user = await UserModel.create({
      email: `session_resilience_${Date.now()}_${process.pid}@example.com`,
      name: 'Session User',
      role: 'qa',
      passwordHash: 'hashed_pw',
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => appServer.close(() => resolve()));
  });

  test('tells an ended cookie apart from a missing or forged one', async () => {
    const sessionId = await sessionManager.createSession(user.id);
    const ended = await withCookie(
      cookieToken(sessionId, (env.JWT_ACCESS_TTL_MINUTES + 1) * 60_000),
    );
    assert.equal(ended.status, 401);
    assert.equal(await errorCode(ended), 'SESSION_EXPIRED');

    const missing = await getSession({});
    assert.equal(missing.status, 401);
    assert.equal(await errorCode(missing), 'UNAUTHORIZED');

    const forged = await withCookie(`${cookieToken(sessionId)}x`);
    assert.equal(forged.status, 401);
    assert.equal(await errorCode(forged), 'UNAUTHORIZED');
  });

  test('answers a database failure with a server error, not with a signed-out 401', async () => {
    // PostgreSQL itself refuses this id ("invalid input syntax for type uuid"): a real query error.
    const res = await withCookie(cookieToken('not-a-uuid'));
    assert.equal(res.status, 500);
    assert.equal(res.headers.get('set-cookie'), null);
  });

  test('renews an older cookie when a page is opened, and extends the session with it', async () => {
    const sessionId = await sessionManager.createSession(user.id);
    const nearlyEnded = new Date(Date.now() + 60_000);
    await AuthSessionModel.update({ expiresAt: nearlyEnded }, { where: { id: sessionId } });

    const oldToken = cookieToken(sessionId, SESSION_RENEW_AFTER_MS + 60_000);
    const res = await withCookie(oldToken);
    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie, 'expected a renewed cookie');
    assert.match(setCookie, /HttpOnly/);
    const newToken = decodeURIComponent(setCookie.split(';')[0]!.split('=')[1]!);
    assert.equal(verifyToken(newToken).sessionId, sessionId);
    assert.ok(verifyToken(newToken).exp! > verifyToken(oldToken).exp!);
    assert.equal((await withCookie(newToken)).status, 200);

    const session = await AuthSessionModel.findByPk(sessionId);
    assert.ok(new Date(session!.expiresAt) > nearlyEnded);
  });

  test('leaves a fresh cookie, a Bearer caller, and a revoked session alone', async () => {
    const sessionId = await sessionManager.createSession(user.id);
    const fresh = await withCookie(cookieToken(sessionId));
    assert.equal(fresh.status, 200);
    assert.equal(fresh.headers.get('set-cookie'), null);

    const oldToken = cookieToken(sessionId, SESSION_RENEW_AFTER_MS + 60_000);
    const bearer = await getSession({ Authorization: `Bearer ${oldToken}` });
    assert.equal(bearer.status, 200);
    assert.equal(bearer.headers.get('set-cookie'), null);

    await sessionManager.revokeSession(sessionId, user.id);
    const revoked = await withCookie(oldToken);
    assert.equal(revoked.status, 401);
    assert.equal(await errorCode(revoked), 'SESSION_OVERRIDDEN');
    assert.equal(revoked.headers.get('set-cookie'), null);
  });
});
