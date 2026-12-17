import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugActivityModel,
  BugModel,
  NotificationOutboxModel,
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
 * BUG-SOURCES BI-P2 (ADR-048, QA-011) against PostgreSQL: QA/Owner/Admin triage a `needs_triage`
 * finding into `open` or `rejected`; rejected Bugs no longer hold release readiness.
 */
describe('BUG-SOURCES BI-P2 triage HTTP API Integration Tests', () => {
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let feature: TaskModel;
  let otherFeature: TaskModel;
  let requirement: RequirementModel;
  let otherRequirement: RequirementModel;
  type Key = 'owner' | 'po' | 'qa' | 'dev';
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
    return { status: response.status, json: text ? JSON.parse(text) : {} };
  }

  const bugsPath = () => `/workspaces/${workspace.id}/bugs`;
  const triagePath = (bugId: string) => `${bugsPath()}/${bugId}/triage`;

  async function finding(title: string, featureTask: TaskModel = feature): Promise<string> {
    const created = await api('POST', bugsPath(), cookies.dev, {
      featureTaskId: featureTask.id,
      source: 'dev_finding',
      title,
      reproductionDetails: 'Steps to reproduce.',
      environment: 'development',
      severity: 'low',
      scope: 'in_scope' as const,
    });
    assert.strictEqual(created.status, 201, JSON.stringify(created.json));
    return (created.json.bug as { id: string }).id;
  }

  async function readinessGateStatus(): Promise<string[]> {
    const readiness = await api(
      'GET',
      `/workspaces/${workspace.id}/release-readiness?featureTaskIds=${feature.id}`,
      cookies.qa,
    );
    assert.strictEqual(readiness.status, 200, JSON.stringify(readiness.json));
    const statuses: string[] = [];
    const collect = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        if (record.code === 'unverified_bugs' && typeof record.status === 'string') {
          statuses.push(record.status);
        }
        Object.values(record).forEach(collect);
      }
    };
    collect(readiness.json);
    return statuses;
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
    for (const key of ['owner', 'po', 'qa', 'dev'] as const) {
      users[key] = await UserModel.create({
        email: `bug_triage_${key}_${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `Bug Triage ${key}`,
        role: key,
      });
    }
    workspace = await WorkspaceModel.create({
      name: 'Bug Triage Workspace',
      slug: `bug-triage-${stamp}`,
      ownerId: users.owner.id,
    });
    for (const key of ['owner', 'po', 'qa', 'dev'] as const) {
      await WorkspaceMemberModel.create({
        workspaceId: workspace.id,
        userId: users[key].id,
        role: key,
      });
      const sessionId = await sessionManager.createSession(users[key].id, 'BugTriage', '127.0.0.1');
      const token = signToken({
        userId: users[key].id,
        email: users[key].email,
        role: users[key].role,
        sessionId,
      });
      cookies[key] = `${accessTokenCookieName}=${token}`;
    }

    feature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Checkout',
      reporterId: users.po.id,
      status: 'in_progress',
    });
    otherFeature = await TaskModel.create({
      workspaceId: workspace.id,
      title: 'Profile',
      reporterId: users.po.id,
      status: 'in_progress',
    });
    for (const parent of [feature, otherFeature]) {
      await TaskModel.create({
        workspaceId: workspace.id,
        parentTaskId: parent.id,
        title: `${parent.title} API`,
        reporterId: users.po.id,
        assigneeId: users.dev.id,
        deliveryArea: 'backend',
        status: 'in_progress',
      } as never);
    }
    requirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-CHK-${stamp}`,
      title: 'Checkout totals',
      createdBy: users.po.id,
    } as never);
    otherRequirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-PRF-${stamp}`,
      title: 'Profile photo',
      createdBy: users.po.id,
    } as never);
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: feature.id,
      requirementId: requirement.id,
      linkedBy: users.po.id,
    } as never);
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: otherFeature.id,
      requirementId: otherRequirement.id,
      linkedBy: users.po.id,
    } as never);
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-3.1: accepting sets final severity, Developer, Requirement, opens the Bug and audits it', async () => {
    const bugId = await finding('Total ignores voucher');

    const missingRequirement = await api('POST', triagePath(bugId), cookies.qa, {
      outcome: 'accept',
      severity: 'high',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
    });
    assert.strictEqual(missingRequirement.status, 400, 'dev_finding needs a Requirement');
    const wrongRequirement = await api('POST', triagePath(bugId), cookies.qa, {
      outcome: 'accept',
      severity: 'high',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
      requirementId: otherRequirement.id,
    });
    assert.strictEqual(wrongRequirement.status, 400, 'Requirement must belong to the Feature');
    const nonDeveloper = await api('POST', triagePath(bugId), cookies.qa, {
      outcome: 'accept',
      severity: 'high',
      scope: 'in_scope' as const,
      assigneeId: users.qa.id,
      requirementId: requirement.id,
    });
    assert.strictEqual(nonDeveloper.status, 400, 'assignee must be a Developer');
    assert.strictEqual((await BugModel.findByPk(bugId))?.status, 'needs_triage');

    const accepted = await api('POST', triagePath(bugId), cookies.qa, {
      outcome: 'accept',
      severity: 'high',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
      requirementId: requirement.id,
    });
    assert.strictEqual(accepted.status, 200, JSON.stringify(accepted.json));
    const row = await BugModel.findByPk(bugId);
    assert.ok(row);
    assert.strictEqual(row.status, 'open');
    assert.strictEqual(row.severity, 'high');
    assert.strictEqual(row.assigneeId, users.dev.id);
    assert.strictEqual(row.requirementId, requirement.id);
    assert.strictEqual(row.triagedBy, users.qa.id);
    assert.ok(row.triagedAt);
    assert.strictEqual(row.triageOutcome, null);

    const activity = await BugActivityModel.findOne({ where: { bugId, action: 'bug_triaged' } });
    assert.ok(activity);
    assert.strictEqual(activity.fromStatus, 'needs_triage');
    assert.strictEqual(activity.toStatus, 'open');
    assert.strictEqual(
      (activity.metadata as { previousSeverity?: string }).previousSeverity,
      'low',
    );

    // Now it is ordinary fix work for the Developer.
    const queue = await api('GET', `${bugsPath()}?queue=assigned_work`, cookies.dev);
    assert.ok((queue.json.bugs as Array<{ id: string }>).some((bug) => bug.id === bugId));

    const again = await api('POST', triagePath(bugId), cookies.qa, {
      outcome: 'not_a_bug',
      note: 'Second thoughts',
    });
    assert.strictEqual(again.status, 409, 'only needs_triage Bugs can be triaged');
  });

  test('AC-3.2: duplicate and not-a-bug reject with an outcome and stop holding readiness', async () => {
    const original = await finding('Original rounding issue');
    const accept = await api('POST', triagePath(original), cookies.owner, {
      outcome: 'accept',
      severity: 'medium',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
      requirementId: requirement.id,
    });
    assert.strictEqual(accept.status, 200, 'Owner may triage');
    // Test setup: mark accepted Bugs (this one and the first test's) verified so only triage
    // statuses decide the gate below.
    await BugModel.update(
      { status: 'verified', resolvedAt: new Date(), verifiedAt: new Date() },
      { where: { workspaceId: workspace.id, status: 'open' } },
    );

    const duplicate = await finding('Rounding again');
    const notABug = await finding('Expected behaviour');
    assert.deepStrictEqual(await readinessGateStatus(), ['failed'], 'needs_triage holds readiness');

    const otherFeatureBug = await finding('Other feature bug', otherFeature);
    const crossFeature = await api('POST', triagePath(duplicate), cookies.qa, {
      outcome: 'duplicate',
      duplicateOfBugId: otherFeatureBug,
    });
    assert.strictEqual(crossFeature.status, 400, 'duplicate must be on the same Feature');
    const selfDuplicate = await api('POST', triagePath(duplicate), cookies.qa, {
      outcome: 'duplicate',
      duplicateOfBugId: duplicate,
    });
    assert.strictEqual(selfDuplicate.status, 400);
    const missingNote = await api('POST', triagePath(notABug), cookies.qa, {
      outcome: 'not_a_bug',
    });
    assert.strictEqual(missingNote.status, 400, 'not_a_bug needs a reason');

    const dup = await api('POST', triagePath(duplicate), cookies.qa, {
      outcome: 'duplicate',
      duplicateOfBugId: original,
    });
    assert.strictEqual(dup.status, 200, JSON.stringify(dup.json));
    const reject = await api('POST', triagePath(notABug), cookies.qa, {
      outcome: 'not_a_bug',
      note: 'Works as specified in the PRD.',
    });
    assert.strictEqual(reject.status, 200, JSON.stringify(reject.json));

    const dupRow = await BugModel.findByPk(duplicate);
    assert.strictEqual(dupRow?.status, 'rejected');
    assert.strictEqual(dupRow?.triageOutcome, 'duplicate');
    assert.strictEqual(dupRow?.duplicateOfBugId, original);
    const rejectRow = await BugModel.findByPk(notABug);
    assert.strictEqual(rejectRow?.status, 'rejected');
    assert.strictEqual(rejectRow?.triageOutcome, 'not_a_bug');
    assert.strictEqual(rejectRow?.triageNote, 'Works as specified in the PRD.');

    const notified = await NotificationOutboxModel.findAll({
      where: { recipientUserId: users.dev.id },
    });
    assert.ok(
      notified.some((item) => item.eventKey.startsWith('bug-triage:')),
      'the reporter hears the triage outcome',
    );

    // Only rejected Bugs remain on the Feature: the gate passes.
    assert.deepStrictEqual(await readinessGateStatus(), ['passed']);
  });

  test('AC-3.1: a QA outside the Feature gets its Requirement choices from the Bug', async () => {
    const bugId = await finding('Voucher total rounding');
    const subtask = await TaskModel.findOne({ where: { parentTaskId: feature.id } });
    const subtaskRequirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-CHK-SUB-${Date.now()}`,
      title: 'Checkout API rounding',
      createdBy: users.po.id,
    } as never);
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: subtask!.id,
      requirementId: subtaskRequirement.id,
      linkedBy: users.po.id,
    } as never);
    const optionsPath = `${bugsPath()}/${bugId}/triage-options`;

    // The QA works on no Subtask of this Feature, so the Feature route stays closed (AUTH-013) …
    const featureRoute = await api(
      'GET',
      `/workspaces/${workspace.id}/tasks/${feature.id}/requirements`,
      cookies.qa,
    );
    assert.strictEqual(featureRoute.status, 403, JSON.stringify(featureRoute.json));
    // … but triage options list the Feature and Subtask Requirements, code and title only.
    for (const key of ['qa', 'owner'] as const) {
      const options = await api('GET', optionsPath, cookies[key]);
      assert.strictEqual(options.status, 200, `${key} ${JSON.stringify(options.json)}`);
      assert.deepStrictEqual(
        options.json,
        {
          requirements: [
            { id: requirement.id, code: requirement.code, title: requirement.title },
            {
              id: subtaskRequirement.id,
              code: subtaskRequirement.code,
              title: subtaskRequirement.title,
            },
          ].sort((a, b) => a.code.localeCompare(b.code)),
        },
        key,
      );
    }
    for (const key of ['dev', 'po'] as const) {
      assert.strictEqual((await api('GET', optionsPath, cookies[key])).status, 403, key);
    }
    assert.strictEqual(
      (
        await api(
          'GET',
          `${bugsPath()}/00000000-0000-4000-8000-000000000000/triage-options`,
          cookies.qa,
        )
      ).status,
      404,
    );
    // A malformed id is a bad request, not a server error (verifier G5 #4).
    assert.strictEqual(
      (await api('GET', `${bugsPath()}/not-a-uuid/triage-options`, cookies.qa)).status,
      400,
    );
    assert.strictEqual(
      (await api('POST', triagePath('not-a-uuid'), cookies.qa, { outcome: 'not_a_bug', note: 'x' }))
        .status,
      400,
    );

    // A choice from the options is accepted; afterwards the Bug no longer offers triage.
    const accepted = await api('POST', triagePath(bugId), cookies.qa, {
      outcome: 'accept',
      severity: 'medium',
      scope: 'in_scope' as const,
      assigneeId: users.dev.id,
      requirementId: subtaskRequirement.id,
    });
    assert.strictEqual(accepted.status, 200, JSON.stringify(accepted.json));
    assert.strictEqual((await api('GET', optionsPath, cookies.qa)).status, 409);
  });

  test('AC-3.3: Developer and PO cannot triage', async () => {
    const bugId = await finding('Developer cannot self-triage');
    for (const key of ['dev', 'po'] as const) {
      const response = await api('POST', triagePath(bugId), cookies[key], {
        outcome: 'not_a_bug',
        note: 'nope',
      });
      assert.strictEqual(response.status, 403, key);
    }
    assert.strictEqual((await BugModel.findByPk(bugId))?.status, 'needs_triage');
  });
});
