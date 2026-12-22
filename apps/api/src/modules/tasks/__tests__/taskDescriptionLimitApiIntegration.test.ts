import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { TASK_DESCRIPTION_MAX_LENGTH } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  TaskActivityModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/** TASK-DESCRIPTION-LIMIT P1: description length over HTTP on PostgreSQL; no mocks. */
describe('Task description limit HTTP / PostgreSQL Integration (TASK-DESCRIPTION-LIMIT)', () => {
  const stamp = Date.now();
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let feature: TaskModel;
  let subtask: TaskModel;
  const cookies: Record<string, string> = {};

  /** A QA scope with a styled Mermaid diagram: the text that the old 5.000 limit refused. */
  const diagramDescription = [
    '### Diagram Skenario Uji',
    '```mermaid',
    'flowchart TD',
    ...Array.from(
      { length: 120 },
      (_, i) => `  Q${i}["🔑 Skenario ${i}:<br>• Langkah — hasil"] --> Q${i + 1}`,
    ),
    '```',
    '| ID | Skenario |\n| :--- | :--- |\n| TC-F0-01 | Login salah password |',
  ].join('\n');

  async function member(key: 'po' | 'qa' | 'otherQa', role: 'po' | 'qa') {
    const user = await UserModel.create({
      email: `${key}-description-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: `Description ${key}`,
      role,
    });
    await WorkspaceMemberModel.create({ workspaceId: workspace.id, userId: user.id, role });
    const sessionId = await sessionManager.createSession(user.id, 'DescriptionTest', '127.0.0.1');
    cookies[key] =
      `${accessTokenCookieName}=${signToken({ userId: user.id, email: user.email, role: user.role, sessionId })}`;
    return user;
  }

  const call = async (actor: string, method: string, path: string, body?: unknown) => {
    const response = await fetch(`${baseUrl}/workspaces/${workspace.id}/tasks${path}`, {
      method,
      headers: { Cookie: cookies[actor], 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      body: (await response.json().catch(() => null)) as {
        data?: { id: string; description: string | null };
        detail?: string;
        errors?: Array<{ field: string; message: string }>;
      },
    };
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
    const owner = await UserModel.create({
      email: `owner-description-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Description owner',
      role: 'admin',
    });
    workspace = await WorkspaceModel.create({
      name: `Description ${stamp}`,
      slug: `description-${stamp}`,
      ownerId: owner.id,
    });
    const po = await member('po', 'po');
    const qa = await member('qa', 'qa');
    await member('otherQa', 'qa');
    feature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Description Feature',
      status: 'todo',
      priority: 'medium',
      reporterId: po.id,
    });
    subtask = await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: feature.id,
      deliveryArea: 'qa',
      title: 'Verifikasi RBAC',
      description: 'Deskripsi awal',
      status: 'todo',
      priority: 'high',
      reporterId: po.id,
      assigneeId: qa.id,
    });
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-1.1: a description above the old 5.000 limit is saved and read back unchanged', async () => {
    assert.ok(diagramDescription.length > 5_000);
    assert.ok(diagramDescription.length < TASK_DESCRIPTION_MAX_LENGTH);

    const saved = await call('po', 'PATCH', `/${subtask.id}`, { description: diagramDescription });
    assert.strictEqual(saved.status, 200, JSON.stringify(saved.body));

    const read = await call('qa', 'GET', `/${subtask.id}`);
    assert.strictEqual(read.status, 200);
    assert.strictEqual(read.body.data?.description, diagramDescription);

    const activity = await TaskActivityModel.findOne({
      where: { taskId: subtask.id },
      order: [['createdAt', 'DESC']],
    });
    const changes = (
      activity?.metadataJson as { changes?: { description?: { old: string; new: string } } }
    )?.changes;
    assert.strictEqual(changes?.description?.old, 'Deskripsi awal');
    assert.strictEqual(changes?.description?.new, diagramDescription);

    const created = await call('po', 'POST', '', {
      workspaceId: workspace.id,
      title: 'Feature dengan diagram',
      description: diagramDescription,
    });
    assert.strictEqual(created.status, 201, JSON.stringify(created.body));
    assert.strictEqual(created.body.data?.description, diagramDescription);
  });

  test('AC-1.1: exactly the limit fits the request body, even with three-byte characters', async () => {
    const atLimit = '—'.repeat(TASK_DESCRIPTION_MAX_LENGTH);
    const saved = await call('po', 'PATCH', `/${subtask.id}`, { description: atLimit });
    assert.strictEqual(saved.status, 200, JSON.stringify(saved.body).slice(0, 300));
    const row = await TaskModel.findByPk(subtask.id);
    assert.strictEqual(row?.description, atLimit);
  });

  test('AC-1.2: one character over the limit is refused with the field and limit, nothing is written', async () => {
    const before = await TaskModel.findByPk(subtask.id);
    const refused = await call('po', 'PATCH', `/${subtask.id}`, {
      description: 'a'.repeat(TASK_DESCRIPTION_MAX_LENGTH + 1),
    });
    assert.strictEqual(refused.status, 400);
    assert.strictEqual(refused.body.errors?.[0]?.field, 'description');
    assert.match(String(refused.body.detail), /at most 20000 character/);
    const afterRow = await TaskModel.findByPk(subtask.id);
    assert.strictEqual(afterRow?.description, before?.description);
  });

  test('AC-1.3: the longer limit does not change who may edit a Subtask', async () => {
    const before = await TaskModel.findByPk(subtask.id);
    const refused = await call('otherQa', 'PATCH', `/${subtask.id}`, {
      description: diagramDescription,
    });
    assert.strictEqual(refused.status, 403, JSON.stringify(refused.body).slice(0, 300));
    const afterRow = await TaskModel.findByPk(subtask.id);
    assert.strictEqual(afterRow?.description, before?.description);
  });
});
