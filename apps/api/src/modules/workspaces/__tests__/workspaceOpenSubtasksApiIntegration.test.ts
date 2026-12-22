import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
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

/** ROLE-REPORTS AC-5.2: the Workspace list says where the caller still has a Subtask to finish. */
describe('Workspace list hasOpenSubtasks / PostgreSQL integration', () => {
  const stamp = Date.now();
  let server: Server;
  let baseUrl: string;
  let owner: UserModel;
  let dev: UserModel;
  let workspaces: WorkspaceModel[];

  const flags = async (user: UserModel) => {
    const sessionId = await sessionManager.createSession(user.id, 'TestRunner', '127.0.0.1');
    const token = signToken({ userId: user.id, email: user.email, role: user.role, sessionId });
    const response = await fetch(`${baseUrl}/workspaces`, {
      headers: { Cookie: `${accessTokenCookieName}=${token}` },
    });
    assert.strictEqual(response.status, 200);
    const { data } = (await response.json()) as {
      data: { id: string; hasOpenSubtasks: boolean }[];
    };
    return workspaces.map((ws) => data.find((row) => row.id === ws.id)?.hasOpenSubtasks);
  };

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
    [owner, dev] = await Promise.all(
      ['owner', 'dev'].map((name) =>
        UserModel.create({
          email: `open-subtasks-${name}-${stamp}@example.com`,
          passwordHash: 'hashed_pw',
          name,
          role: 'dev',
        }),
      ),
    );
    workspaces = await Promise.all(
      ['a', 'b'].map((key) =>
        WorkspaceModel.create({
          name: `Open Subtasks ${key} ${stamp}`,
          slug: `open-subtasks-${key}-${stamp}`,
          ownerId: owner.id,
        }),
      ),
    );
    await WorkspaceMemberModel.bulkCreate(
      workspaces.flatMap((ws) => [
        { workspaceId: ws.id, userId: owner.id, role: 'owner' as const },
        { workspaceId: ws.id, userId: dev.id, role: 'dev' as const },
      ]),
    );
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    const workspaceId = workspaces.map((ws) => ws.id);
    await TaskModel.destroy({ where: { workspaceId }, force: true });
    await WorkspaceMemberModel.destroy({ where: { workspaceId }, force: true });
    await WorkspaceModel.destroy({ where: { id: workspaceId }, force: true });
  });

  test('counts only the caller’s own unfinished Subtasks, per Workspace', async () => {
    const [ws] = workspaces;
    const base = { workspaceId: ws.id, priority: 'medium' as const, reporterId: owner.id };
    // A Feature the Owner reports or is assigned to is not a Subtask.
    const feature = await TaskModel.create({
      ...base,
      title: 'Feature',
      status: 'in_progress',
      assigneeId: owner.id,
    });
    const subtask = (assigneeId: string) =>
      TaskModel.create({
        ...base,
        title: 'Subtask',
        parentTaskId: feature.id,
        deliveryArea: 'backend',
        status: 'todo',
        assigneeId,
      });
    await subtask(dev.id);
    assert.deepStrictEqual(await flags(owner), [false, false], 'work of someone else');
    assert.deepStrictEqual(await flags(dev), [true, false]);

    const own = await subtask(owner.id);
    assert.deepStrictEqual(await flags(owner), [true, false]);
    await own.update({ status: 'in_review' });
    assert.deepStrictEqual(await flags(owner), [true, false], 'still open while in review');
    for (const status of ['done', 'canceled'] as const) {
      await own.update({ status });
      assert.deepStrictEqual(await flags(owner), [false, false], status);
    }
  });
});
