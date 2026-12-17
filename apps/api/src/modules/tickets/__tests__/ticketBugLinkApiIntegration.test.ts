import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  TicketEventModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/**
 * USER-TICKETS TK-P2 (AC-3.2, AC-4.2, AC-5.1–AC-5.3) and TK-P3 (AC-6.1) against PostgreSQL:
 * QA/Owner/Admin turn tickets into `user_ticket` Bugs or link them; Bug readers see the ticket
 * summary without reporter data; a ticket is resolved only once every linked Bug is verified; notes are append-only.
 */
describe('USER-TICKETS TK-P2/TK-P3 HTTP API Integration Tests', () => {
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let other: WorkspaceModel;
  let feature: TaskModel;
  let otherBug: BugModel;
  type Key = 'owner' | 'admin' | 'po' | 'qa' | 'dev' | 'support';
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

  const ticketsPath = () => `/workspaces/${workspace.id}/tickets`;
  type Detail = {
    number: number;
    status: string;
    allowedNextStatuses: string[];
    resolveBlockedReason: string | null;
    linkedBugs: Array<{ id: string; title: string; status: string }>;
    events: Array<{ type: string; payload: Record<string, unknown> }>;
  };
  async function newTicket(title: string, cookie = cookies.support): Promise<Detail> {
    const created = await api('POST', ticketsPath(), cookie, {
      title,
      description: `${title}: terjadi setelah update aplikasi.`,
      severity: 'high',
      scope: 'in_scope' as const,
      channel: 'whatsapp',
      receivedAt: '2026-12-11T03:00:00.000Z',
      reporterName: 'Rahasia Pelapor',
      customerRef: 'CUST-RAHASIA',
    });
    assert.strictEqual(created.status, 201, JSON.stringify(created.json));
    return created.json.ticket as Detail;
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
    for (const key of ['owner', 'admin', 'po', 'qa', 'dev', 'support'] as const) {
      users[key] = await UserModel.create({
        email: `tk2_${key}_${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `TK2 ${key}`,
        role: key === 'support' ? 'viewer' : key,
      });
      const sessionId = await sessionManager.createSession(users[key].id, 'TK2', '127.0.0.1');
      cookies[key] = `${accessTokenCookieName}=${signToken({
        userId: users[key].id,
        email: users[key].email,
        role: users[key].role,
        sessionId,
      })}`;
    }
    workspace = await WorkspaceModel.create({
      name: 'TK2 WS',
      slug: `tk2-${stamp}`,
      ownerId: users.owner.id,
    });
    other = await WorkspaceModel.create({
      name: 'TK2 Other',
      slug: `tk2-other-${stamp}`,
      ownerId: users.owner.id,
    });
    for (const key of ['owner', 'admin', 'po', 'qa', 'dev', 'support'] as const) {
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
    feature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Top up',
      reporterId: users.po.id,
      // The Developer works on this Feature, so AUTH-013 lets them read its Bugs.
      assigneeId: users.dev.id,
      status: 'in_progress',
    });
    const otherFeature = await TaskModel.create({
      workspaceId: other.id,
      title: 'Other',
      reporterId: users.owner.id,
      status: 'in_progress',
    });
    otherBug = await BugModel.create({
      workspaceId: other.id,
      featureTaskId: otherFeature.id,
      title: 'Bug lain',
      assigneeId: users.owner.id,
      severity: 'low',
      scope: 'in_scope' as const,
      status: 'open',
      source: 'production',
      environment: 'production',
      reproductionDetails: 'x',
      createdBy: users.owner.id,
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-5.1: QA turns a ticket into a user_ticket Bug on the production fixes Feature', async () => {
    const ticket = await newTicket('Saldo tidak muncul');
    const converted = await api('POST', `${ticketsPath()}/${ticket.number}/to-bug`, cookies.qa, {
      useProductionFixes: true,
      severity: 'critical',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    assert.strictEqual(converted.status, 201, JSON.stringify(converted.json));
    const detail = converted.json.ticket as Detail;
    assert.strictEqual(detail.status, 'in_progress');
    assert.strictEqual(detail.linkedBugs.length, 1);
    assert.deepStrictEqual(
      detail.events.map((event) => event.type),
      ['created', 'linked_bug', 'status_changed'],
    );

    const bug = await BugModel.findByPk(detail.linkedBugs[0].id);
    assert.ok(bug);
    assert.strictEqual(bug.source, 'user_ticket');
    assert.strictEqual(bug.status, 'open');
    assert.strictEqual(bug.environment, 'production');
    assert.strictEqual(bug.severity, 'critical');
    assert.strictEqual(bug.assigneeId, users.dev.id);
    assert.strictEqual(bug.title, 'Saldo tidak muncul');
    const fixes = await TaskModel.findByPk(bug.featureTaskId);
    assert.strictEqual(fixes?.systemKind, 'production_fixes');
    assert.strictEqual(fixes?.title, 'Perbaikan production');

    // Two first uses at once still make one production fixes Feature.
    const [a, b] = await Promise.all([newTicket('Paralel A'), newTicket('Paralel B')]);
    const results = await Promise.all(
      [a, b].map((t) =>
        api('POST', `${ticketsPath()}/${t.number}/to-bug`, cookies.owner, {
          useProductionFixes: true,
          severity: 'medium',
          scope: 'in_scope' as const,
          assigneeId: users.dev.id,
        }),
      ),
    );
    results.forEach((result) =>
      assert.strictEqual(result.status, 201, JSON.stringify(result.json)),
    );
    assert.strictEqual(
      await TaskModel.count({
        where: { workspaceId: workspace.id, systemKind: 'production_fixes' },
      }),
      1,
    );

    // A chosen Feature with a Requirement, by an Admin.
    const requirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-TK2-${Date.now()}`,
      title: 'Saldo bertambah',
      createdBy: users.po.id,
    } as never);
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: feature.id,
      requirementId: requirement.id,
      linkedBy: users.po.id,
    } as never);
    const onFeature = await newTicket('Di Feature');
    const chosen = await api('POST', `${ticketsPath()}/${onFeature.number}/to-bug`, cookies.admin, {
      featureTaskId: feature.id,
      requirementId: requirement.id,
      severity: 'high',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
      title: 'Saldo top up tidak bertambah',
    });
    assert.strictEqual(chosen.status, 201, JSON.stringify(chosen.json));
    const chosenBug = await BugModel.findByPk((chosen.json.ticket as Detail).linkedBugs[0].id);
    assert.strictEqual(chosenBug?.featureTaskId, feature.id);
    assert.strictEqual(chosenBug?.requirementId, requirement.id);
    assert.strictEqual(chosenBug?.title, 'Saldo top up tidak bertambah');

    // Invalid input: both targets, a non-Developer assignee, a closed ticket.
    const invalid = await newTicket('Invalid');
    const both = await api('POST', `${ticketsPath()}/${invalid.number}/to-bug`, cookies.qa, {
      featureTaskId: feature.id,
      useProductionFixes: true,
      severity: 'low',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    assert.strictEqual(both.status, 400);
    const notDev = await api('POST', `${ticketsPath()}/${invalid.number}/to-bug`, cookies.qa, {
      useProductionFixes: true,
      severity: 'low',
      scope: 'in_scope' as const,
      assigneeId: users.qa.id,
    });
    assert.strictEqual(notDev.status, 400, JSON.stringify(notDev.json));
    await api('POST', `${ticketsPath()}/${invalid.number}/status`, cookies.qa, {
      status: 'closed',
      closeReason: 'Dobel',
    });
    const closed = await api('POST', `${ticketsPath()}/${invalid.number}/to-bug`, cookies.qa, {
      useProductionFixes: true,
      severity: 'low',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    assert.strictEqual(closed.status, 409);
  });

  test('AC-5.2: a second ticket links to the existing Bug without a new Bug', async () => {
    const first = await newTicket('Refund belum masuk');
    const converted = await api('POST', `${ticketsPath()}/${first.number}/to-bug`, cookies.qa, {
      useProductionFixes: true,
      severity: 'high',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    const bugId = (converted.json.ticket as Detail).linkedBugs[0].id;
    const bugsBefore = await BugModel.count({ where: { workspaceId: workspace.id } });

    const second = await newTicket('Refund juga belum masuk');
    const linked = await api('POST', `${ticketsPath()}/${second.number}/link-bug`, cookies.qa, {
      bugId,
    });
    assert.strictEqual(linked.status, 200, JSON.stringify(linked.json));
    const detail = linked.json.ticket as Detail;
    assert.strictEqual(detail.status, 'in_progress');
    assert.deepStrictEqual(
      detail.linkedBugs.map((bug) => bug.id),
      [bugId],
    );
    assert.strictEqual(await BugModel.count({ where: { workspaceId: workspace.id } }), bugsBefore);

    const again = await api('POST', `${ticketsPath()}/${second.number}/link-bug`, cookies.qa, {
      bugId,
    });
    assert.strictEqual(again.status, 409);
    const foreign = await api('POST', `${ticketsPath()}/${second.number}/link-bug`, cookies.qa, {
      bugId: otherBug.id,
    });
    assert.strictEqual(foreign.status, 404);

    // The list shows how many Bugs each ticket has.
    const list = await api('GET', `${ticketsPath()}?view=all`, cookies.qa);
    const row = (list.json.tickets as Array<{ number: number; linkedBugCount: number }>).find(
      (ticket) => ticket.number === second.number,
    );
    assert.strictEqual(row?.linkedBugCount, 1);
  });

  test('AC-5.3: Support, Developer and PO cannot turn tickets into Bugs or link them', async () => {
    const ticket = await newTicket('Tidak boleh');
    const bug = await BugModel.findOne({ where: { workspaceId: workspace.id } });
    for (const key of ['support', 'dev', 'po'] as const) {
      const toBug = await api('POST', `${ticketsPath()}/${ticket.number}/to-bug`, cookies[key], {
        useProductionFixes: true,
        severity: 'low',
        scope: 'in_scope' as const,
        assigneeId: users.dev.id,
      });
      assert.strictEqual(toBug.status, 403, `${key} to-bug`);
      const link = await api('POST', `${ticketsPath()}/${ticket.number}/link-bug`, cookies[key], {
        bugId: bug!.id,
      });
      assert.strictEqual(link.status, 403, `${key} link-bug`);
    }
    const unchanged = await api('GET', `${ticketsPath()}/${ticket.number}`, cookies.support);
    assert.strictEqual((unchanged.json.ticket as Detail).status, 'new');
    assert.deepStrictEqual((unchanged.json.ticket as Detail).linkedBugs, []);
  });

  test('AC-3.2: Bug readers see the ticket summary without reporter data', async () => {
    const ticket = await newTicket('Keluhan untuk Developer');
    const converted = await api('POST', `${ticketsPath()}/${ticket.number}/to-bug`, cookies.qa, {
      featureTaskId: feature.id,
      severity: 'medium',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    const bugId = (converted.json.ticket as Detail).linkedBugs[0].id;
    for (const key of ['dev', 'po', 'qa'] as const) {
      const read = await api('GET', `/workspaces/${workspace.id}/bugs/${bugId}`, cookies[key]);
      assert.strictEqual(read.status, 200, `${key} ${JSON.stringify(read.json)}`);
      const tickets = (read.json.bug as { tickets: unknown }).tickets;
      assert.deepStrictEqual(
        tickets,
        {
          count: 1,
          items: [
            {
              number: ticket.number,
              title: 'Keluhan untuk Developer',
              description: 'Keluhan untuk Developer: terjadi setelah update aplikasi.',
              channel: 'whatsapp',
            },
          ],
        },
        key,
      );
      const raw = JSON.stringify(read.json);
      assert.ok(!raw.includes('Rahasia Pelapor') && !raw.includes('CUST-RAHASIA'), key);
    }
  });

  test('AC-4.2: a ticket is resolved only when every linked Bug is verified', async () => {
    const ticket = await newTicket('Selesai setelah rilis');
    const converted = await api('POST', `${ticketsPath()}/${ticket.number}/to-bug`, cookies.qa, {
      featureTaskId: feature.id,
      severity: 'medium',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    const detail = converted.json.ticket as Detail;
    const bug = (await BugModel.findByPk(detail.linkedBugs[0].id))!;
    assert.ok(!detail.allowedNextStatuses.includes('resolved'));
    assert.match(detail.resolveBlockedReason ?? '', /Menunggu bug terverifikasi/);
    const early = await api('POST', `${ticketsPath()}/${ticket.number}/status`, cookies.qa, {
      status: 'resolved',
    });
    assert.strictEqual(early.status, 409);

    // A second linked Bug that is not verified keeps the ticket open.
    const second = await newTicket('Bug kedua');
    const secondBug = await api('POST', `${ticketsPath()}/${second.number}/to-bug`, cookies.qa, {
      featureTaskId: feature.id,
      severity: 'low',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    const secondBugId = (secondBug.json.ticket as Detail).linkedBugs[0].id;
    await api('POST', `${ticketsPath()}/${ticket.number}/link-bug`, cookies.qa, {
      bugId: secondBugId,
    });
    await bug.update({ status: 'verified', resolvedAt: new Date(), verifiedAt: new Date() });
    const half = await api('GET', `${ticketsPath()}/${ticket.number}`, cookies.qa);
    assert.ok(!(half.json.ticket as Detail).allowedNextStatuses.includes('resolved'));
    assert.match(
      (half.json.ticket as Detail).resolveBlockedReason ?? '',
      /Menunggu bug terverifikasi/,
    );

    await BugModel.update(
      { status: 'verified', resolvedAt: new Date(), verifiedAt: new Date() },
      { where: { id: secondBugId } },
    );
    const ready = await api('GET', `${ticketsPath()}/${ticket.number}`, cookies.support);
    const readyDetail = ready.json.ticket as Detail;
    assert.ok(readyDetail.allowedNextStatuses.includes('resolved'));
    assert.strictEqual(readyDetail.resolveBlockedReason, null);
    const resolved = await api(
      'POST',
      `${ticketsPath()}/${ticket.number}/status`,
      cookies.support,
      {
        status: 'resolved',
      },
    );
    assert.strictEqual(resolved.status, 200, JSON.stringify(resolved.json));
    assert.strictEqual((resolved.json.ticket as Detail).status, 'resolved');

    // Without any linked Bug, "Selesai" says why.
    const lone = await newTicket('Tanpa bug');
    await api('POST', `${ticketsPath()}/${lone.number}/status`, cookies.qa, {
      status: 'in_review',
    });
    const working = await api('POST', `${ticketsPath()}/${lone.number}/status`, cookies.qa, {
      status: 'in_progress',
    });
    assert.match(
      (working.json.ticket as Detail).resolveBlockedReason ?? '',
      /Tautkan tiket ke bug/,
    );
  });

  test('AC-6.1: ticket readers add notes and replies that cannot be changed', async () => {
    const ticket = await newTicket('Butuh balasan');
    const note = await api('POST', `${ticketsPath()}/${ticket.number}/notes`, cookies.support, {
      kind: 'reply',
      body: '  Sudah kami teruskan ke tim teknis.  ',
    });
    assert.strictEqual(note.status, 201, JSON.stringify(note.json));
    const internal = await api('POST', `${ticketsPath()}/${ticket.number}/notes`, cookies.qa, {
      kind: 'note',
      body: 'Cek log pembayaran.',
    });
    assert.strictEqual(internal.status, 201);
    const events = (internal.json.ticket as Detail).events.filter((event) =>
      ['note', 'reply'].includes(event.type),
    );
    assert.deepStrictEqual(
      events.map((event) => [event.type, event.payload.body]),
      [
        ['reply', 'Sudah kami teruskan ke tim teknis.'],
        ['note', 'Cek log pembayaran.'],
      ],
    );
    for (const key of ['dev', 'po'] as const) {
      const denied = await api('POST', `${ticketsPath()}/${ticket.number}/notes`, cookies[key], {
        kind: 'note',
        body: 'x',
      });
      assert.strictEqual(denied.status, 403, key);
    }
    const blank = await api('POST', `${ticketsPath()}/${ticket.number}/notes`, cookies.qa, {
      kind: 'note',
      body: '   ',
    });
    assert.strictEqual(blank.status, 400);
    const stored = await TicketEventModel.findOne({ where: { type: 'reply' } });
    await assert.rejects(stored!.update({ payloadJson: { body: 'diubah' } }), /append-only/);
    await assert.rejects(stored!.destroy(), /append-only/);
  });

  test('AC-1.1 / AC-2.1: Owner and Admin give the support role over HTTP; Admin records tickets (verifier G5 #5)', async () => {
    const api2 = (method: 'POST' | 'PATCH', path: string, cookie: string, body: unknown) =>
      fetch(`${baseUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(body),
      });
    const email = `tk2_new_support_${Date.now()}@example.com`;
    const invited = await api2('POST', `/workspaces/${workspace.id}/members`, cookies.admin, {
      email,
      role: 'support',
    });
    assert.strictEqual(invited.status, 201, await invited.text());
    const newUser = await UserModel.findOne({ where: { email } });
    assert.strictEqual(newUser?.role, 'viewer');
    const membership = await WorkspaceMemberModel.findOne({
      where: { workspaceId: workspace.id, userId: newUser!.id },
    });
    assert.strictEqual(membership?.role, 'support');

    const qaEmail = `tk2_qa_to_support_${Date.now()}@example.com`;
    const qaInvite = await api2('POST', `/workspaces/${workspace.id}/members`, cookies.owner, {
      email: qaEmail,
      role: 'qa',
    });
    assert.strictEqual(qaInvite.status, 201, await qaInvite.text());
    const qaUser = await UserModel.findOne({ where: { email: qaEmail } });
    const changed = await api2(
      'PATCH',
      `/workspaces/${workspace.id}/members/${qaUser!.id}`,
      cookies.owner,
      { role: 'support' },
    );
    assert.strictEqual(changed.status, 200, await changed.text());
    const after = await WorkspaceMemberModel.findOne({
      where: { workspaceId: workspace.id, userId: qaUser!.id },
    });
    assert.strictEqual(after?.role, 'support');

    const byAdmin = await newTicket('Dicatat Admin', cookies.admin);
    assert.strictEqual(byAdmin.status, 'new');
  });
});
