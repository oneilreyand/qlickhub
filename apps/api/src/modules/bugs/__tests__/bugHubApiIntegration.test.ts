import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  RequirementModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/**
 * BUG-SOURCES BI-P3 (AC-4.1) against PostgreSQL: the Bug Hub lists Bugs across the caller's
 * Workspaces; a Developer sees Bugs on Features they may read (AUTH-013) and nothing else.
 */
describe('BUG-SOURCES BI-P3 Bug Hub HTTP API Integration Tests', () => {
  let server: Server;
  let baseUrl: string;
  let wsA: WorkspaceModel;
  let wsB: WorkspaceModel;
  let wsC: WorkspaceModel;
  let readable: TaskModel;
  let hidden: TaskModel;
  let featureB: TaskModel;
  type Key = 'owner' | 'qa' | 'dev' | 'otherDev';
  const users = {} as Record<Key, UserModel>;
  const cookies = {} as Record<Key, string>;
  const ids: Record<string, string> = {};

  async function get(path: string, cookie: string) {
    const response = await fetch(`${baseUrl}${path}`, { headers: { Cookie: cookie } });
    const text = await response.text();
    return { status: response.status, json: text ? JSON.parse(text) : {} };
  }

  async function bug(
    workspaceId: string,
    featureTaskId: string,
    title: string,
    fields: Partial<{
      status: 'needs_triage' | 'open' | 'rejected';
      source: 'dev_finding' | 'qa_test' | 'production';
      assigneeId: string | null;
      createdBy: string;
      severity: 'low' | 'high';
      createdAt: Date;
    }> = {},
  ) {
    const requirement = await RequirementModel.create({
      workspaceId,
      code: `REQ-${title.replace(/\W/g, '').slice(0, 20)}-${Date.now()}`,
      title,
      createdBy: users.owner.id,
    } as never);
    const status = fields.status ?? 'open';
    const created = await BugModel.create({
      workspaceId,
      featureTaskId,
      requirementId: status === 'open' ? requirement.id : null,
      assigneeId: fields.assigneeId === undefined ? users.otherDev.id : fields.assigneeId,
      title,
      severity: fields.severity ?? 'low',
      status,
      source: fields.source ?? 'qa_test',
      reproductionDetails: 'Steps.',
      createdBy: fields.createdBy ?? users.qa.id,
      ...(status === 'rejected' ? { triageOutcome: 'not_a_bug', triageNote: 'n/a' } : {}),
    });
    if (fields.createdAt) {
      await sequelize.query('UPDATE bugs SET created_at = :at WHERE id = :id', {
        replacements: { at: fields.createdAt, id: created.id },
      });
    }
    ids[title] = created.id;
    return created;
  }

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
    for (const key of ['owner', 'qa', 'dev', 'otherDev'] as const) {
      users[key] = await UserModel.create({
        email: `bug_hub_${key}_${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `Bug Hub ${key}`,
        role: key === 'otherDev' ? 'dev' : key,
      });
      const sessionId = await sessionManager.createSession(users[key].id, 'BugHub', '127.0.0.1');
      cookies[key] = `${accessTokenCookieName}=${signToken({
        userId: users[key].id,
        email: users[key].email,
        role: users[key].role,
        sessionId,
      })}`;
    }
    wsA = await WorkspaceModel.create({
      name: 'Hub A',
      slug: `hub-a-${stamp}`,
      ownerId: users.owner.id,
    });
    wsB = await WorkspaceModel.create({
      name: 'Hub B',
      slug: `hub-b-${stamp}`,
      ownerId: users.owner.id,
    });
    wsC = await WorkspaceModel.create({
      name: 'Hub C',
      slug: `hub-c-${stamp}`,
      ownerId: users.owner.id,
    });
    // A: owner, qa, dev, otherDev. B: owner, dev is QA there. C: owner only (not shared).
    for (const [ws, key, role] of [
      [wsA, 'owner', 'owner'],
      [wsA, 'qa', 'qa'],
      [wsA, 'dev', 'dev'],
      [wsA, 'otherDev', 'dev'],
      [wsB, 'owner', 'owner'],
      [wsB, 'dev', 'qa'],
      [wsB, 'otherDev', 'dev'],
      [wsC, 'owner', 'owner'],
      [wsC, 'otherDev', 'dev'],
    ] as const) {
      await WorkspaceMemberModel.create({ workspaceId: ws.id, userId: users[key].id, role });
    }
    readable = await TaskModel.create({
      workspaceId: wsA.id,
      title: 'Readable',
      reporterId: users.owner.id,
      status: 'in_progress',
    });
    hidden = await TaskModel.create({
      workspaceId: wsA.id,
      title: 'Hidden',
      reporterId: users.owner.id,
      status: 'in_progress',
    });
    featureB = await TaskModel.create({
      workspaceId: wsB.id,
      title: 'Feature B',
      reporterId: users.owner.id,
      status: 'in_progress',
    });
    const featureC = await TaskModel.create({
      workspaceId: wsC.id,
      title: 'Feature C',
      reporterId: users.owner.id,
      status: 'in_progress',
    });
    for (const [ws, parent, assignee] of [
      [wsA, readable, users.dev],
      [wsA, hidden, users.otherDev],
      [wsB, featureB, users.otherDev],
      [wsC, featureC, users.otherDev],
    ] as const) {
      await TaskModel.create({
        workspaceId: ws.id,
        parentTaskId: parent.id,
        title: `${parent.title} work`,
        reporterId: users.owner.id,
        assigneeId: assignee.id,
        deliveryArea: 'backend',
        status: 'in_progress',
      } as never);
    }

    await bug(wsA.id, readable.id, 'A readable open', { severity: 'high' });
    await bug(wsA.id, hidden.id, 'A hidden open');
    await bug(wsA.id, hidden.id, 'A hidden logged by dev', {
      status: 'needs_triage',
      source: 'dev_finding',
      assigneeId: null,
      createdBy: users.dev.id,
      createdAt: new Date('2026-12-01T00:00:00Z'),
    });
    await bug(wsA.id, readable.id, 'A readable triage', {
      status: 'needs_triage',
      source: 'dev_finding',
      assigneeId: null,
      createdBy: users.otherDev.id,
      createdAt: new Date('2026-12-02T00:00:00Z'),
    });
    await bug(wsA.id, readable.id, 'A rejected', {
      status: 'rejected',
      source: 'dev_finding',
      assigneeId: null,
    });
    await bug(wsB.id, featureB.id, 'B production', {
      source: 'production',
      createdBy: users.owner.id,
    });
    await bug(wsC.id, featureC.id, 'C not a member', { createdBy: users.owner.id });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const titles = (json: { bugs: Array<{ title: string }> }) =>
    json.bugs.map((item) => item.title).sort();

  test('AC-4.1: a Developer reads Bugs on readable Features, own findings, and all Bugs where QA', async () => {
    const hub = await get('/me/bugs', cookies.dev);
    assert.strictEqual(hub.status, 200, JSON.stringify(hub.json));
    assert.deepStrictEqual(titles(hub.json), [
      'A hidden logged by dev',
      'A readable open',
      'A readable triage',
      'A rejected',
      'B production',
    ]);
    const workspaceNames = new Set(
      (hub.json.bugs as Array<{ workspace: { name: string } }>).map((item) => item.workspace.name),
    );
    assert.deepStrictEqual([...workspaceNames].sort(), ['Hub A', 'Hub B']);
    assert.deepStrictEqual(hub.json.triageWorkspaceIds, [wsB.id], 'dev is QA (triager) only in B');
    assert.deepStrictEqual(hub.json.counts, { needsTriage: 2, all: 5 });

    // Single-Bug reads follow the same rule.
    assert.strictEqual(
      (await get(`/workspaces/${wsA.id}/bugs/${ids['A readable open']}`, cookies.dev)).status,
      200,
      'readable Feature',
    );
    assert.strictEqual(
      (await get(`/workspaces/${wsA.id}/bugs/${ids['A hidden open']}`, cookies.dev)).status,
      403,
      'Feature the Developer does not work on',
    );
    assert.strictEqual(
      (await get(`/workspaces/${wsC.id}/bugs/${ids['C not a member']}`, cookies.dev)).status,
      403,
      'not a member',
    );
    const workspaceList = await get(`/workspaces/${wsA.id}/bugs`, cookies.dev);
    assert.deepStrictEqual(titles(workspaceList.json), [
      'A hidden logged by dev',
      'A readable open',
      'A readable triage',
      'A rejected',
    ]);
  });

  test('AC-4.1: QA/Owner see every Bug of their Workspaces with filters and oldest-first triage', async () => {
    const owner = await get('/me/bugs', cookies.owner);
    assert.strictEqual(owner.json.bugs.length, 7);
    assert.deepStrictEqual(
      (owner.json.triageWorkspaceIds as string[]).sort(),
      [wsA.id, wsB.id, wsC.id].sort(),
    );

    const triage = await get(`/me/bugs?status=needs_triage&workspaceId=${wsA.id}`, cookies.qa);
    assert.strictEqual(triage.status, 200);
    assert.deepStrictEqual(
      triage.json.bugs.map((item: { title: string }) => item.title),
      ['A hidden logged by dev', 'A readable triage'],
      'oldest first',
    );
    const production = await get('/me/bugs?source=production', cookies.owner);
    assert.deepStrictEqual(titles(production.json), ['B production']);
    const high = await get('/me/bugs?severity=high', cookies.owner);
    assert.deepStrictEqual(titles(high.json), ['A readable open']);
    const forbidden = await get(`/me/bugs?workspaceId=${wsC.id}`, cookies.qa);
    assert.strictEqual(forbidden.status, 403);
    const invalid = await get('/me/bugs?source=rumor', cookies.qa);
    assert.strictEqual(invalid.status, 400);
  });
});
