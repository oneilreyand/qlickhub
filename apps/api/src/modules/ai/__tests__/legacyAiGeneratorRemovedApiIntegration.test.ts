import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/**
 * LEGACY-AI-GENERATOR-REMOVAL AC-1.1 against PostgreSQL: the four legacy AI Task Generator
 * endpoints no longer exist for an authenticated Workspace Owner and create no Feature.
 */
describe('Legacy AI Task Generator endpoints are removed (HTTP / PostgreSQL)', () => {
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let cookie: string;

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
    const stamp = Date.now();
    const owner = await UserModel.create({
      email: `legacy_ai_owner_${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Legacy AI Owner',
      role: 'owner',
    });
    workspace = await WorkspaceModel.create({
      name: 'Legacy AI WS',
      slug: `legacy-ai-${stamp}`,
      ownerId: owner.id,
    });
    await WorkspaceMemberModel.create({
      workspaceId: workspace.id,
      userId: owner.id,
      role: 'owner',
    });
    const sessionId = await sessionManager.createSession(owner.id, 'Legacy AI', '127.0.0.1');
    cookie = `${accessTokenCookieName}=${signToken({
      userId: owner.id,
      email: owner.email,
      role: owner.role,
      sessionId,
    })}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  for (const endpoint of [
    'generate-task-draft',
    'chat-refinement',
    'synthesize-from-chat',
    'apply-task-draft',
  ]) {
    test(`POST /workspaces/:id/ai/${endpoint} answers 404 and writes nothing`, async () => {
      const before = await TaskModel.count({ where: { workspaceId: workspace.id } });
      const response = await fetch(`${baseUrl}/workspaces/${workspace.id}/ai/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ prompt: 'Buat fitur login dengan Google untuk pengguna baru.' }),
      });
      assert.strictEqual(response.status, 404);
      assert.strictEqual(await TaskModel.count({ where: { workspaceId: workspace.id } }), before);
    });
  }
});
