import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugActivityModel,
  BugModel,
  NotificationOutboxModel,
  QaSignOffModel,
  ReleaseDecisionCancellationModel,
  ReleaseDecisionModel,
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/**
 * BUG-SOURCES BI-P1 (ADR-048) against a real PostgreSQL database: every Bug records its source,
 * a Developer logs findings as `needs_triage`, and a production Bug may reference an approved
 * release decision of the same Feature.
 */
describe('BUG-SOURCES BI-P1 HTTP API Integration Tests', () => {
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let feature: TaskModel;
  let otherFeature: TaskModel;
  let requirement: RequirementModel;
  const users: Record<'owner' | 'po' | 'qa' | 'dev' | 'otherDev', UserModel> = {} as never;
  const cookies: Record<keyof typeof users, string> = {} as never;
  let approvedRelease: ReleaseDecisionModel;
  let otherFeatureRelease: ReleaseDecisionModel;
  let cancelledRelease: ReleaseDecisionModel;
  let rejectedRelease: ReleaseDecisionModel;

  async function authCookie(user: UserModel): Promise<string> {
    const sessionId = await sessionManager.createSession(user.id, 'BugSources', '127.0.0.1');
    const token = signToken({ userId: user.id, email: user.email, role: user.role, sessionId });
    return `${accessTokenCookieName}=${token}`;
  }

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
    return { status: response.status, json: text ? JSON.parse(text) : {} };
  }

  async function release(
    featureTask: TaskModel,
    decision: 'approved' | 'rejected',
  ): Promise<ReleaseDecisionModel> {
    const signOff = await QaSignOffModel.create({
      workspaceId: workspace.id,
      featureTaskId: featureTask.id,
      decision: 'approved',
      readinessSnapshot: {},
      signedBy: users.qa.id,
    } as never);
    return ReleaseDecisionModel.create({
      workspaceId: workspace.id,
      featureTaskId: featureTask.id,
      qaSignOffId: signOff.id,
      decision,
      readinessSnapshot: {},
      decidedBy: users.owner.id,
    } as never);
  }

  const bugsPath = () => `/workspaces/${workspace.id}/bugs`;
  const finding = (overrides: Record<string, unknown> = {}) => ({
    featureTaskId: feature.id,
    source: 'dev_finding',
    title: 'Refund amount rounds down',
    reproductionDetails: 'Refund Rp 10.500 and open the receipt.',
    environment: 'development',
    severity: 'high',
    scope: 'in_scope' as const,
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
    for (const [key, role] of [
      ['owner', 'owner'],
      ['po', 'po'],
      ['qa', 'qa'],
      ['dev', 'dev'],
      ['otherDev', 'dev'],
    ] as const) {
      users[key] = await UserModel.create({
        email: `bug_sources_${key}_${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `Bug Sources ${key}`,
        role,
      });
    }
    workspace = await WorkspaceModel.create({
      name: 'Bug Sources Workspace',
      slug: `bug-sources-${stamp}`,
      ownerId: users.owner.id,
    });
    for (const key of Object.keys(users) as Array<keyof typeof users>) {
      await WorkspaceMemberModel.create({
        workspaceId: workspace.id,
        userId: users[key].id,
        role: key === 'otherDev' ? 'dev' : (key as 'owner' | 'po' | 'qa' | 'dev'),
      });
      cookies[key] = await authCookie(users[key]);
    }

    feature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Refund flow',
      reporterId: users.po.id,
      status: 'in_progress',
    });
    otherFeature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Loyalty points',
      reporterId: users.po.id,
      status: 'in_progress',
    });
    // AUTH-013: `dev` holds a Subtask under `feature`; `otherDev` holds nothing there.
    await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: feature.id,
      title: 'Refund API',
      reporterId: users.po.id,
      assigneeId: users.dev.id,
      deliveryArea: 'backend',
      status: 'in_progress',
    } as never);
    await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: otherFeature.id,
      title: 'Points API',
      reporterId: users.po.id,
      assigneeId: users.otherDev.id,
      deliveryArea: 'backend',
      status: 'in_progress',
    } as never);
    requirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-REFUND-${stamp}`,
      title: 'Refund keeps cents',
      createdBy: users.po.id,
    } as never);
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: feature.id,
      requirementId: requirement.id,
      linkedBy: users.po.id,
    } as never);

    approvedRelease = await release(feature, 'approved');
    otherFeatureRelease = await release(otherFeature, 'approved');
    rejectedRelease = await release(feature, 'rejected');
    cancelledRelease = await release(feature, 'approved');
    await ReleaseDecisionCancellationModel.create({
      workspaceId: workspace.id,
      releaseDecisionId: cancelledRelease.id,
      featureTaskId: feature.id,
      cancelledBy: users.owner.id,
      reason: 'Rolled back after smoke test.',
    } as never);
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-1.1/AC-1.3: QA Bugs record their source and accept the development environment', async () => {
    const staging = await api('POST', bugsPath(), cookies.qa, {
      featureTaskId: feature.id,
      requirementId: requirement.id,
      assigneeId: users.dev.id,
      title: 'Staging receipt typo',
      reproductionDetails: 'Open the receipt.',
      severity: 'low',
      scope: 'in_scope' as const,
    });
    assert.strictEqual(staging.status, 201, JSON.stringify(staging.json));
    const stagingBug = staging.json.bug as Record<string, unknown>;
    assert.strictEqual(stagingBug.source, 'qa_test');
    assert.strictEqual(stagingBug.status, 'open');

    const production = await api('POST', bugsPath(), cookies.qa, {
      featureTaskId: feature.id,
      assigneeId: users.dev.id,
      environment: 'production',
      title: 'Production refund fails',
      reproductionDetails: 'Refund any order in Production.',
      severity: 'critical',
      scope: 'in_scope' as const,
    });
    assert.strictEqual(production.status, 201, JSON.stringify(production.json));
    const productionBug = production.json.bug as Record<string, unknown>;
    assert.strictEqual(productionBug.source, 'production');
    assert.strictEqual(productionBug.requirementId, null, 'production Bugs may omit Requirement');
    assert.strictEqual(productionBug.requirement, null);

    const development = await api('POST', bugsPath(), cookies.qa, {
      featureTaskId: feature.id,
      requirementId: requirement.id,
      assigneeId: users.dev.id,
      environment: 'development',
      title: 'Dev server crash',
      reproductionDetails: 'Start the dev server.',
      scope: 'out_of_scope' as const,
    });
    assert.strictEqual(development.status, 201, JSON.stringify(development.json));

    const rows = await BugModel.findAll({
      where: {
        id: [
          stagingBug.id as string,
          productionBug.id as string,
          (development.json.bug as { id: string }).id,
        ],
      },
    });
    const byTitle = new Map(rows.map((row) => [row.title, row]));
    assert.strictEqual(byTitle.get('Staging receipt typo')?.source, 'qa_test');
    assert.strictEqual(byTitle.get('Production refund fails')?.source, 'production');
    assert.strictEqual(byTitle.get('Dev server crash')?.environment, 'development');

    const invalidEnvironment = await api('POST', bugsPath(), cookies.qa, {
      featureTaskId: feature.id,
      requirementId: requirement.id,
      assigneeId: users.dev.id,
      environment: 'local',
      title: 'Bad environment',
      reproductionDetails: 'n/a',
    });
    assert.strictEqual(invalidEnvironment.status, 400);

    const missingRequirement = await api('POST', bugsPath(), cookies.qa, {
      featureTaskId: feature.id,
      assigneeId: users.dev.id,
      title: 'QA Bug without Requirement',
      reproductionDetails: 'n/a',
    });
    assert.strictEqual(missingRequirement.status, 400);
    const missingAssignee = await api('POST', bugsPath(), cookies.qa, {
      featureTaskId: feature.id,
      requirementId: requirement.id,
      title: 'QA Bug without assignee',
      reproductionDetails: 'n/a',
    });
    assert.strictEqual(missingAssignee.status, 400);
  });

  test('AC-1.2: a production Bug may reference only an approved, active release of its Feature', async () => {
    const base = {
      featureTaskId: feature.id,
      assigneeId: users.dev.id,
      environment: 'production',
      source: 'production',
      title: 'Release regression',
      reproductionDetails: 'Open refunds after the release.',
      severity: 'high',
      scope: 'in_scope' as const,
    };
    const ok = await api('POST', bugsPath(), cookies.qa, {
      ...base,
      releaseId: approvedRelease.id,
    });
    assert.strictEqual(ok.status, 201, JSON.stringify(ok.json));
    const saved = await BugModel.findByPk((ok.json.bug as { id: string }).id);
    assert.strictEqual(saved?.releaseId, approvedRelease.id);

    for (const releaseId of [otherFeatureRelease.id, cancelledRelease.id, rejectedRelease.id]) {
      const before = await BugModel.count({ where: { workspaceId: workspace.id } });
      const rejected = await api('POST', bugsPath(), cookies.qa, { ...base, releaseId });
      assert.strictEqual(rejected.status, 400, `release ${releaseId} must be rejected`);
      assert.strictEqual(await BugModel.count({ where: { workspaceId: workspace.id } }), before);
    }

    const qaTestWithRelease = await api('POST', bugsPath(), cookies.qa, {
      ...base,
      environment: 'staging',
      source: 'qa_test',
      requirementId: requirement.id,
      releaseId: approvedRelease.id,
    });
    assert.strictEqual(qaTestWithRelease.status, 400);
  });

  test('AC-2.1: a Developer who may read the Feature logs a finding as needs_triage', async () => {
    const created = await api('POST', bugsPath(), cookies.dev, finding({ status: 'open' }));
    assert.strictEqual(created.status, 201, JSON.stringify(created.json));
    const bug = created.json.bug as Record<string, unknown>;
    assert.strictEqual(bug.status, 'needs_triage', 'status is forced, not taken from the body');
    assert.strictEqual(bug.source, 'dev_finding');
    assert.strictEqual(bug.assigneeId, null);
    assert.strictEqual(bug.requirementId, null);
    assert.strictEqual(bug.createdBy, users.dev.id);

    const row = await BugModel.findByPk(bug.id as string);
    assert.ok(row);
    assert.strictEqual(row.status, 'needs_triage');
    assert.strictEqual(row.source, 'dev_finding');
    assert.strictEqual(row.environment, 'development');
    assert.strictEqual(row.severity, 'high');

    const activities = await BugActivityModel.findAll({ where: { bugId: row.id } });
    assert.deepStrictEqual(
      activities.map((activity) => [activity.action, activity.toStatus]),
      [['bug_created', 'needs_triage']],
    );
    const outbox = await NotificationOutboxModel.findAll({
      where: { eventKey: `bug-created:${row.id}` },
    });
    assert.deepStrictEqual(
      outbox.map((item) => item.recipientUserId),
      [users.qa.id],
      'only QA is told a finding waits for triage',
    );

    const readBack = await api('GET', `${bugsPath()}/${row.id}`, cookies.dev);
    assert.strictEqual(readBack.status, 200, 'the reporter reads the finding back');
    const otherDevRead = await api('GET', `${bugsPath()}/${row.id}`, cookies.otherDev);
    assert.strictEqual(otherDevRead.status, 403);

    const listed = await api(
      'GET',
      `${bugsPath()}?featureTaskId=${feature.id}&source=dev_finding`,
      cookies.dev,
    );
    assert.strictEqual(listed.status, 200);
    const listedIds = (listed.json.bugs as Array<{ id: string }>).map((item) => item.id);
    assert.ok(listedIds.includes(row.id));
  });

  test('AC-2.2: other sources, PO, and unreadable Features are refused without saving', async () => {
    const attempts: Array<[string, string, Record<string, unknown>]> = [
      [
        'dev qa_test',
        cookies.dev,
        finding({ source: 'qa_test', requirementId: requirement.id, assigneeId: users.dev.id }),
      ],
      ['dev production', cookies.dev, finding({ source: 'production', assigneeId: users.dev.id })],
      [
        'dev without source',
        cookies.dev,
        finding({ source: undefined, requirementId: requirement.id, assigneeId: users.dev.id }),
      ],
      ['dev on unreadable Feature', cookies.otherDev, finding()],
      ['po finding', cookies.po, finding()],
    ];
    for (const [label, cookie, body] of attempts) {
      const before = await BugModel.count({ where: { workspaceId: workspace.id } });
      const response = await api('POST', bugsPath(), cookie, body);
      assert.strictEqual(response.status, 403, `${label}: ${JSON.stringify(response.json)}`);
      assert.strictEqual(
        await BugModel.count({ where: { workspaceId: workspace.id } }),
        before,
        `${label} must not persist a Bug`,
      );
    }
  });

  test('AC-2.3/AC-3.4: needs_triage stays out of work queues but still holds release readiness', async () => {
    const created = await api(
      'POST',
      bugsPath(),
      cookies.dev,
      finding({ title: 'Self-assigned finding', assigneeId: users.dev.id }),
    );
    assert.strictEqual(created.status, 201, JSON.stringify(created.json));
    const bugId = (created.json.bug as { id: string }).id;

    const assignedWork = await api('GET', `${bugsPath()}?queue=assigned_work`, cookies.dev);
    assert.strictEqual(assignedWork.status, 200);
    assert.ok(
      !(assignedWork.json.bugs as Array<{ id: string; status: string }>).some(
        (bug) => bug.id === bugId || bug.status === 'needs_triage',
      ),
    );
    const retest = await api('GET', `${bugsPath()}?queue=retest`, cookies.qa);
    assert.strictEqual(retest.status, 200);
    assert.ok(!(retest.json.bugs as Array<{ id: string }>).some((bug) => bug.id === bugId));

    const readiness = await api(
      'GET',
      `/workspaces/${workspace.id}/release-readiness?featureTaskIds=${feature.id}`,
      cookies.qa,
    );
    assert.strictEqual(readiness.status, 200, JSON.stringify(readiness.json));
    const gates: Array<{ code: string; status: string }> = [];
    const collect = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        if (record.code === 'unverified_bugs' && typeof record.status === 'string') {
          gates.push(record as { code: string; status: string });
        }
        Object.values(record).forEach(collect);
      }
    };
    collect(readiness.json);
    assert.ok(gates.length > 0, 'readiness returns the unverified_bugs gate');
    assert.ok(gates.every((gate) => gate.status === 'failed'));
  });

  test('PostgreSQL enforces the conditional Requirement/assignee and triage constraints', async () => {
    const base = {
      workspaceId: workspace.id,
      featureTaskId: feature.id,
      title: 'Constraint probe',
      severity: 'low' as const,
      scope: 'in_scope' as const,
      reproductionDetails: 'n/a',
      createdBy: users.qa.id,
    };
    await assert.rejects(
      BugModel.create({
        ...base,
        source: 'qa_test',
        status: 'open',
        requirementId: requirement.id,
        assigneeId: null,
      }),
      /ck_bugs_assignee_required/,
    );
    await assert.rejects(
      BugModel.create({
        ...base,
        source: 'qa_test',
        status: 'open',
        requirementId: null,
        assigneeId: users.dev.id,
      }),
      /ck_bugs_requirement_required/,
    );
    await assert.rejects(
      BugModel.create({
        ...base,
        source: 'dev_finding',
        status: 'rejected',
        requirementId: null,
        assigneeId: null,
      }),
      /ck_bugs_triage_outcome/,
    );
    await assert.rejects(
      BugModel.create({
        ...base,
        source: 'qa_test',
        status: 'open',
        requirementId: requirement.id,
        assigneeId: users.dev.id,
        releaseId: approvedRelease.id,
      }),
      /ck_bugs_release_production/,
    );
  });
});
