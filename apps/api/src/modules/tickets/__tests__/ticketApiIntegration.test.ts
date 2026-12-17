import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  NotificationModel,
  RequirementModel,
  SupportTicketModel,
  TaskModel,
  TicketEventModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/**
 * USER-TICKETS TK-P1 (ADR-049) against PostgreSQL: Support, QA, Owner, and Admin record tickets
 * with a per-Workspace number and an append-only history; Developers and PO are refused; a
 * `support` member is refused by every non-ticket module.
 */
describe('USER-TICKETS TK-P1 HTTP API Integration Tests', () => {
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let other: WorkspaceModel;
  let feature: TaskModel;
  let bug: BugModel;
  type Key = 'owner' | 'po' | 'qa' | 'dev' | 'support';
  const users = {} as Record<Key, UserModel>;
  const cookies = {} as Record<Key, string>;

  async function api(
    method: 'GET' | 'POST',
    path: string,
    cookie: string,
    body?: Record<string, unknown>,
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    try {
      return { status: response.status, json: text ? JSON.parse(text) : {} };
    } catch {
      return { status: response.status, json: { raw: text.slice(0, 200) } };
    }
  }

  const ticketsPath = (ws = workspace.id) => `/workspaces/${ws}/tickets`;
  const draft = (overrides: Record<string, unknown> = {}) => ({
    title: 'Saldo tidak muncul',
    description: 'Setelah top up, saldo tetap 0.',
    severity: 'high',
    scope: 'in_scope' as const,
    channel: 'whatsapp',
    receivedAt: '2026-12-09T03:00:00.000Z',
    reporterName: 'Budi Santoso',
    customerRef: 'CUST-0091',
    ...overrides,
  });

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
    for (const key of ['owner', 'po', 'qa', 'dev', 'support'] as const) {
      users[key] = await UserModel.create({
        email: `tickets_${key}_${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `Tickets ${key}`,
        role: key === 'support' ? 'viewer' : key,
      });
      const sessionId = await sessionManager.createSession(users[key].id, 'Tickets', '127.0.0.1');
      cookies[key] = `${accessTokenCookieName}=${signToken({
        userId: users[key].id,
        email: users[key].email,
        role: users[key].role,
        sessionId,
      })}`;
    }
    workspace = await WorkspaceModel.create({
      name: 'Tickets WS',
      slug: `tickets-${stamp}`,
      ownerId: users.owner.id,
    });
    other = await WorkspaceModel.create({
      name: 'Tickets Other',
      slug: `tickets-other-${stamp}`,
      ownerId: users.owner.id,
    });
    for (const key of ['owner', 'po', 'qa', 'dev', 'support'] as const) {
      await WorkspaceMemberModel.create({
        workspaceId: workspace.id,
        userId: users[key].id,
        role: key,
      });
    }
    await WorkspaceMemberModel.create({
      workspaceId: other.id,
      userId: users.owner.id,
      role: 'owner',
    });
    await WorkspaceMemberModel.create({ workspaceId: other.id, userId: users.qa.id, role: 'qa' });

    feature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Top up',
      reporterId: users.po.id,
      status: 'in_progress',
    });
    const requirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-TOPUP-${stamp}`,
      title: 'Saldo bertambah',
      createdBy: users.po.id,
    } as never);
    bug = await BugModel.create({
      workspaceId: workspace.id,
      featureTaskId: feature.id,
      requirementId: requirement.id,
      assigneeId: users.dev.id,
      title: 'Saldo tidak bertambah',
      severity: 'high',
      scope: 'in_scope' as const,
      status: 'open',
      source: 'qa_test',
      reproductionDetails: 'Top up.',
      createdBy: users.qa.id,
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-2.1: Support, QA, Owner and Admin record tickets numbered per Workspace', async () => {
    const first = await api('POST', ticketsPath(), cookies.support, draft());
    assert.strictEqual(first.status, 201, JSON.stringify(first.json));
    const ticket = first.json.ticket as Record<string, unknown>;
    assert.strictEqual(ticket.number, 1);
    assert.strictEqual(ticket.status, 'new');
    assert.strictEqual(ticket.reporterName, 'Budi Santoso');
    assert.strictEqual(ticket.customerRef, 'CUST-0091');
    assert.deepStrictEqual(ticket.allowedNextStatuses, ['in_review', 'closed']);

    const second = await api(
      'POST',
      ticketsPath(),
      cookies.qa,
      draft({ title: 'Refund', customerRef: null }),
    );
    const third = await api(
      'POST',
      ticketsPath(),
      cookies.owner,
      draft({ title: 'Login', channel: 'email' }),
    );
    assert.strictEqual((second.json.ticket as { number: number }).number, 2);
    assert.strictEqual((third.json.ticket as { number: number }).number, 3);
    const otherWs = await api('POST', ticketsPath(other.id), cookies.qa, draft());
    assert.strictEqual(
      (otherWs.json.ticket as { number: number }).number,
      1,
      'numbers restart per Workspace',
    );

    const concurrent = await Promise.all(
      [0, 1, 2, 3].map((i) =>
        api('POST', ticketsPath(), cookies.qa, draft({ title: `Paralel ${i}` })),
      ),
    );
    const numbers = concurrent
      .map((result) => (result.json.ticket as { number: number }).number)
      .sort();
    assert.deepStrictEqual(
      numbers,
      [4, 5, 6, 7],
      'concurrent tickets get unique sequential numbers',
    );

    const row = await SupportTicketModel.findOne({
      where: { workspaceId: workspace.id, number: 1 },
    });
    assert.strictEqual(row?.createdBy, users.support.id);
    const events = await TicketEventModel.findAll({ where: { ticketId: row!.id } });
    assert.deepStrictEqual(
      events.map((event) => event.type),
      ['created'],
    );

    const invalid = await api('POST', ticketsPath(), cookies.qa, draft({ channel: 'fax' }));
    assert.strictEqual(invalid.status, 400);
    const blank = await api('POST', ticketsPath(), cookies.qa, draft({ reporterName: '   ' }));
    assert.strictEqual(blank.status, 400);
  });

  test('AC-2.2: Developer and PO cannot record or read tickets', async () => {
    for (const key of ['dev', 'po'] as const) {
      const before = await SupportTicketModel.count();
      assert.strictEqual(
        (await api('POST', ticketsPath(), cookies[key], draft())).status,
        403,
        key,
      );
      assert.strictEqual(await SupportTicketModel.count(), before);
      assert.strictEqual((await api('GET', ticketsPath(), cookies[key])).status, 403, key);
      assert.strictEqual((await api('GET', `${ticketsPath()}/1`, cookies[key])).status, 403, key);
    }
  });

  test('AC-3.1: list shows open tickets by default with counts and filters', async () => {
    const list = await api('GET', ticketsPath(), cookies.support);
    assert.strictEqual(list.status, 200, JSON.stringify(list.json));
    const tickets = list.json.tickets as Array<{
      number: number;
      status: string;
      linkedBugCount: number;
    }>;
    assert.ok(tickets.every((ticket) => ticket.status === 'new'));
    assert.deepStrictEqual(list.json.counts, { open: 7, all: 7 });
    assert.strictEqual(tickets[0].linkedBugCount, 0);

    const email = await api('GET', `${ticketsPath()}?channel=email`, cookies.qa);
    assert.deepStrictEqual(
      (email.json.tickets as Array<{ title: string }>).map((ticket) => ticket.title),
      ['Login'],
    );
    const search = await api('GET', `${ticketsPath()}?q=budi&view=all`, cookies.qa);
    assert.ok((search.json.tickets as unknown[]).length >= 1, 'search by reporter name');
    const byNumber = await api('GET', `${ticketsPath()}?q=2`, cookies.qa);
    assert.ok(
      (byNumber.json.tickets as Array<{ number: number }>).some((ticket) => ticket.number === 2),
      'search by ticket number',
    );
    // `%` and `_` are plain text, not wildcards (verifier G5 #8).
    const wildcard = await api('GET', `${ticketsPath()}?q=%25&view=all`, cookies.qa);
    assert.deepStrictEqual(wildcard.json.tickets, []);
    const underscore = await api('GET', `${ticketsPath()}?q=_&view=all`, cookies.qa);
    assert.deepStrictEqual(underscore.json.tickets, []);
  });

  test('AC-4.1: status moves only along the allowed path; closing needs a reason; history is append-only', async () => {
    const path = `${ticketsPath()}/1/status`;
    assert.strictEqual(
      (await api('POST', path, cookies.support, { status: 'in_progress' })).status,
      409,
    );
    for (const status of ['in_review', 'waiting_on_user', 'in_review', 'in_progress']) {
      const moved = await api('POST', path, cookies.support, { status });
      assert.strictEqual(moved.status, 200, `${status}: ${JSON.stringify(moved.json)}`);
    }
    const resolved = await api('POST', path, cookies.qa, { status: 'resolved' });
    assert.strictEqual(resolved.status, 409, 'resolved needs every linked Bug verified (TK-P2)');
    assert.strictEqual(
      (await api('POST', path, cookies.qa, { status: 'closed' })).status,
      400,
      'closing needs a reason',
    );
    const closed = await api('POST', path, cookies.qa, {
      status: 'closed',
      closeReason: 'Pengguna salah nomor rekening',
    });
    assert.strictEqual(closed.status, 200);
    const ticket = closed.json.ticket as {
      status: string;
      closeReason: string;
      allowedNextStatuses: string[];
      events: Array<{ type: string; payload: { from?: string; to?: string } }>;
    };
    assert.strictEqual(ticket.status, 'closed');
    assert.strictEqual(ticket.closeReason, 'Pengguna salah nomor rekening');
    assert.deepStrictEqual(ticket.allowedNextStatuses, []);
    assert.deepStrictEqual(
      ticket.events.map((event) => `${event.type}:${event.payload.to ?? ''}`),
      [
        'created:',
        'status_changed:in_review',
        'status_changed:waiting_on_user',
        'status_changed:in_review',
        'status_changed:in_progress',
        'status_changed:closed',
      ],
    );
    assert.strictEqual(
      (await api('POST', path, cookies.qa, { status: 'in_review' })).status,
      409,
      'closed is final',
    );

    const event = await TicketEventModel.findOne({ where: { type: 'created' } });
    await assert.rejects(event!.update({ type: 'note' }), /append-only/);
    await assert.rejects(event!.destroy(), /append-only/);
  });

  test('AC-1.1: a support member is refused by Task, Feature, bug, test, release and cross-workspace reads', async () => {
    const ws = workspace.id;
    const paths = [
      `/workspaces/${ws}/tasks`,
      `/workspaces/${ws}/tasks/${feature.id}`,
      `/workspaces/${ws}/tasks/${feature.id}/subtasks`,
      `/workspaces/${ws}/bugs`,
      `/workspaces/${ws}/bugs/${bug.id}`,
      `/workspaces/${ws}/test-cases`,
      `/workspaces/${ws}/requirements`,
      `/workspaces/${ws}/release-readiness?featureTaskIds=${feature.id}`,
      `/workspaces/${ws}/my-work-queue`,
      `/workspaces/${ws}/realtime`,
    ];
    for (const path of paths) {
      const response = await api('GET', path, cookies.support);
      assert.ok(
        response.status === 403 || response.status === 404,
        `${path} must refuse support, got ${response.status} ${JSON.stringify(response.json).slice(0, 200)}`,
      );
      assert.notStrictEqual(response.status, 200, path);
    }
    const create = await api('POST', `/workspaces/${ws}/bugs`, cookies.support, {
      featureTaskId: feature.id,
      source: 'dev_finding',
      title: 'x',
      reproductionDetails: 'x',
    });
    assert.strictEqual(create.status, 403);
    const hub = await api('GET', '/me/bugs', cookies.support);
    assert.strictEqual(hub.status, 200);
    assert.deepStrictEqual(hub.json.bugs, [], 'Bug Hub skips support memberships');

    // The same routes still work for the roles that had access (no regression).
    assert.strictEqual((await api('GET', `/workspaces/${ws}/bugs`, cookies.qa)).status, 200);
    assert.strictEqual((await api('GET', `/workspaces/${ws}/tasks`, cookies.po)).status, 200);
  });

  test('AC-1.1: Owner/Admin can give the support role; support cannot be a Task assignee', async () => {
    const member = await WorkspaceMemberModel.findOne({
      where: { workspaceId: workspace.id, userId: users.support.id },
    });
    assert.strictEqual(member?.role, 'support');
    const assign = await api('POST', `/workspaces/${workspace.id}/tasks`, cookies.po, {
      title: 'Subtask untuk support',
      parentTaskId: feature.id,
      assigneeId: users.support.id,
      deliveryArea: 'qa',
    });
    assert.strictEqual(assign.status, 400, JSON.stringify(assign.json));
    assert.match(JSON.stringify(assign.json), /Support members cannot be assigned/);
  });

  test('AC-1.1: Task discussions never notify or mention a support member (verifier G5 #1)', async () => {
    const commentsPath = (taskId: string) => `/workspaces/${workspace.id}/tasks/${taskId}/comments`;
    const supportNotifications = () =>
      NotificationModel.count({ where: { userId: users.support.id, workspaceId: workspace.id } });
    const before = await supportNotifications();

    // A mention of a support member is refused.
    const quiet = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Diskusi tertutup',
      reporterId: users.po.id,
      status: 'in_progress',
    });
    const mention = await api('POST', commentsPath(quiet.id), cookies.po, {
      body: 'Tolong cek',
      mentionedUserIds: [users.support.id],
    });
    assert.strictEqual(mention.status, 400, JSON.stringify(mention.json));

    // @channel with no participants falls back to the members, without support.
    const channel = await api('POST', commentsPath(quiet.id), cookies.po, {
      body: '@channel rilis besok',
    });
    assert.strictEqual(channel.status, 201, JSON.stringify(channel.json));
    assert.ok(
      (await NotificationModel.count({
        where: { userId: users.owner.id, workspaceId: workspace.id, taskId: quiet.id },
      })) >= 1,
      '@channel fallback reached the other members',
    );

    // A member moved to support who still assigns an older Task gets nothing from it.
    const older = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Task lama',
      reporterId: users.po.id,
      assigneeId: users.support.id,
      status: 'in_progress',
    });
    const update = await api('POST', commentsPath(older.id), cookies.po, { body: 'Update' });
    assert.strictEqual(update.status, 201, JSON.stringify(update.json));

    assert.strictEqual(await supportNotifications(), before);
  });
});
