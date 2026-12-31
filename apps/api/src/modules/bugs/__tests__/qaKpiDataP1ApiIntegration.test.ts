import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugActivityModel,
  BugModel,
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseVersionModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { updateTestCaseMcp } from '../../mcp/mcpWriteService.js';

/**
 * QA-KPI-DATA KD-P1 (ADR-054, QA-012) against a real PostgreSQL database: Test Cases carry a
 * critical-risk flag (versioned, filterable, writable by the QA agent), and Bugs carry a release
 * scope that QA sets at creation or triage.
 */
describe('QA-KPI-DATA KD-P1 HTTP API Integration Tests', () => {
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let feature: TaskModel;
  let requirement: RequirementModel;
  const users: Record<'owner' | 'po' | 'qa' | 'dev', UserModel> = {} as never;
  const cookies: Record<keyof typeof users, string> = {} as never;

  async function authCookie(user: UserModel): Promise<string> {
    const sessionId = await sessionManager.createSession(user.id, 'QaKpiData', '127.0.0.1');
    const token = signToken({ userId: user.id, email: user.email, role: user.role, sessionId });
    return `${accessTokenCookieName}=${token}`;
  }

  async function api(
    method: 'GET' | 'POST' | 'PATCH',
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
    return { status: response.status, json: text ? JSON.parse(text) : {} };
  }

  const ws = () => `/workspaces/${workspace.id}`;
  const qaBug = (overrides: Record<string, unknown> = {}) => ({
    featureTaskId: feature.id,
    requirementId: requirement.id,
    assigneeId: users.dev.id,
    title: 'Refund receipt shows the wrong total',
    reproductionDetails: 'Refund a partial order and open the receipt.',
    severity: 'high',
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
    for (const role of ['owner', 'po', 'qa', 'dev'] as const) {
      users[role] = await UserModel.create({
        email: `qa_kpi_p1_${role}_${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `QA KPI ${role}`,
        role,
      });
    }
    workspace = await WorkspaceModel.create({
      name: 'QA KPI Data Workspace',
      slug: `qa-kpi-p1-${stamp}`,
      ownerId: users.owner.id,
    });
    for (const role of Object.keys(users) as Array<keyof typeof users>) {
      await WorkspaceMemberModel.create({
        workspaceId: workspace.id,
        userId: users[role].id,
        role,
      });
      cookies[role] = await authCookie(users[role]);
    }
    feature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Partial refund',
      reporterId: users.po.id,
      status: 'in_progress',
    });
    await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: feature.id,
      title: 'Refund API',
      reporterId: users.po.id,
      assigneeId: users.dev.id,
      deliveryArea: 'backend',
      status: 'in_progress',
    } as never);
    // AUTH-021: only the QA of the Feature changes its draft Test Cases.
    await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: feature.id,
      title: 'Refund QA',
      reporterId: users.po.id,
      assigneeId: users.qa.id,
      deliveryArea: 'qa',
      status: 'in_progress',
    } as never);
    requirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-KPI-${stamp}`,
      title: 'Refund total is exact',
      createdBy: users.po.id,
    } as never);
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: feature.id,
      requirementId: requirement.id,
      linkedBy: users.po.id,
    } as never);
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-1.1/AC-1.2/AC-7.1: critical risk is stored, versioned, filterable and agent-writable', async () => {
    const created = await api('POST', `${ws()}/test-cases`, cookies.qa, {
      title: 'Refund above the paid amount is refused',
      requirementIds: [requirement.id],
      steps: ['Refund Rp 20.000 on a Rp 10.000 order'],
      expectedResult: 'Refund refused',
      criticalRisk: true,
    });
    assert.strictEqual(created.status, 201, JSON.stringify(created.json));
    const testCase = (created.json.testCase ?? created.json) as Record<string, unknown>;
    assert.strictEqual(testCase.criticalRisk, true);
    const plain = await api('POST', `${ws()}/test-cases`, cookies.qa, {
      title: 'Refund receipt shows the order number',
      requirementIds: [requirement.id],
    });
    assert.strictEqual(plain.status, 201, JSON.stringify(plain.json));
    const plainCase = (plain.json.testCase ?? plain.json) as Record<string, unknown>;
    assert.strictEqual(plainCase.criticalRisk, false, 'default is false');

    const firstVersion = await TestCaseVersionModel.findOne({
      where: { testCaseId: testCase.id as string, revision: 1 },
    });
    assert.strictEqual(
      (firstVersion?.definitionSnapshot as Record<string, unknown>).criticalRisk,
      true,
      'the flag is part of the revision snapshot',
    );

    const filtered = await api('GET', `${ws()}/test-cases?criticalRisk=true`, cookies.qa);
    assert.strictEqual(filtered.status, 200);
    const filteredCases = (filtered.json.testCases ?? filtered.json) as Array<{ id: string }>;
    assert.deepStrictEqual(
      filteredCases.map((item) => item.id),
      [testCase.id],
    );

    // The QA agent clears the flag through MCP; the change is audited as an agent action.
    const updated = await updateTestCaseMcp(
      users.qa.id,
      { workspaceId: workspace.id, testCaseId: testCase.id, criticalRisk: false },
      { clientId: 'test-client' },
    );
    assert.strictEqual(updated.criticalRisk, false);
    const activity = await TestCaseActivityModel.findOne({
      where: { testCaseId: testCase.id as string },
      order: [['createdAt', 'DESC']],
    });
    const metadata = activity?.metadata as Record<string, unknown>;
    assert.ok((metadata.updatedFields as string[]).includes('criticalRisk'));
    assert.strictEqual(metadata.via, 'mcp');
    assert.strictEqual(metadata.actorType, 'agent');

    await assert.rejects(
      () =>
        updateTestCaseMcp(users.qa.id, {
          workspaceId: workspace.id,
          testCaseId: testCase.id,
          kpiScore: 3,
        }),
      /BAD_REQUEST:/,
      'AI-021: unknown KPI fields are refused',
    );
  });

  test('AC-2.1: QA must choose a scope; the Bug and its activity record it', async () => {
    const before = await BugModel.count({ where: { workspaceId: workspace.id } });
    const missing = await api('POST', `${ws()}/bugs`, cookies.qa, qaBug());
    assert.strictEqual(missing.status, 400, JSON.stringify(missing.json));
    assert.strictEqual(await BugModel.count({ where: { workspaceId: workspace.id } }), before);

    const invalid = await api('POST', `${ws()}/bugs`, cookies.qa, qaBug({ scope: 'partly' }));
    assert.strictEqual(invalid.status, 400);

    const outOfScope = await api(
      'POST',
      `${ws()}/bugs`,
      cookies.qa,
      qaBug({ scope: 'out_of_scope', title: 'Typo in the help page' }),
    );
    assert.strictEqual(outOfScope.status, 201, JSON.stringify(outOfScope.json));
    const bug = outOfScope.json.bug as Record<string, unknown>;
    assert.strictEqual(bug.scope, 'out_of_scope', 'an out-of-scope Bug is still recorded');
    const created = await BugActivityModel.findOne({
      where: { bugId: bug.id as string, action: 'bug_created' },
    });
    assert.strictEqual((created?.metadata as Record<string, unknown>).scope, 'out_of_scope');
  });

  test('AC-2.2: a Developer finding has no scope until QA accepts it with one', async () => {
    const finding = await api('POST', `${ws()}/bugs`, cookies.dev, {
      featureTaskId: feature.id,
      source: 'dev_finding',
      title: 'Refund rounding',
      reproductionDetails: 'Refund Rp 10.500.',
      severity: 'medium',
      scope: 'in_scope',
    });
    assert.strictEqual(finding.status, 201, JSON.stringify(finding.json));
    const bug = finding.json.bug as Record<string, unknown>;
    assert.strictEqual(bug.scope, null, 'the Developer estimate does not set scope');

    const noScope = await api('POST', `${ws()}/bugs/${bug.id}/triage`, cookies.qa, {
      outcome: 'accept',
      severity: 'high',
      assigneeId: users.dev.id,
      requirementId: requirement.id,
    });
    assert.strictEqual(noScope.status, 400, JSON.stringify(noScope.json));

    const accepted = await api('POST', `${ws()}/bugs/${bug.id}/triage`, cookies.qa, {
      outcome: 'accept',
      severity: 'high',
      scope: 'in_scope',
      assigneeId: users.dev.id,
      requirementId: requirement.id,
    });
    assert.strictEqual(accepted.status, 200, JSON.stringify(accepted.json));
    const acceptedBug = (accepted.json.bug ?? accepted.json) as Record<string, unknown>;
    assert.strictEqual(acceptedBug.scope, 'in_scope');
    assert.strictEqual(acceptedBug.status, 'open');
  });

  test('AC-2.3: an undecided scope is filterable and only QA/Owner/Admin may set it', async () => {
    const legacy = await BugModel.create({
      workspaceId: workspace.id,
      featureTaskId: feature.id,
      requirementId: requirement.id,
      assigneeId: users.dev.id,
      title: 'Older Bug without scope',
      severity: 'low',
      status: 'open',
      source: 'qa_test',
      reproductionDetails: 'Steps.',
      createdBy: users.qa.id,
    });
    const unset = await api('GET', `${ws()}/bugs?scope=unset`, cookies.qa);
    assert.strictEqual(unset.status, 200);
    const unsetIds = ((unset.json.bugs ?? unset.json) as Array<{ id: string }>).map((b) => b.id);
    assert.ok(unsetIds.includes(legacy.id));

    const devAttempt = await api('PATCH', `${ws()}/bugs/${legacy.id}`, cookies.dev, {
      scope: 'in_scope',
    });
    assert.strictEqual(devAttempt.status, 403, JSON.stringify(devAttempt.json));
    const poAttempt = await api('PATCH', `${ws()}/bugs/${legacy.id}`, cookies.po, {
      scope: 'in_scope',
    });
    assert.strictEqual(poAttempt.status, 403);

    const set = await api('PATCH', `${ws()}/bugs/${legacy.id}`, cookies.qa, { scope: 'in_scope' });
    assert.strictEqual(set.status, 200, JSON.stringify(set.json));
    const activity = await BugActivityModel.findOne({
      where: { bugId: legacy.id, action: 'bug_updated' },
      order: [['createdAt', 'DESC']],
    });
    const metadata = activity?.metadata as Record<string, unknown>;
    assert.strictEqual(metadata.scope, 'in_scope');
    assert.strictEqual(metadata.previousScope, null);

    const inScope = await api('GET', `${ws()}/bugs?scope=in_scope`, cookies.qa);
    const inScopeIds = ((inScope.json.bugs ?? inScope.json) as Array<{ id: string }>).map(
      (b) => b.id,
    );
    assert.ok(inScopeIds.includes(legacy.id));
  });
});
