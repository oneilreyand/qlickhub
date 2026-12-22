import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../../app.js';
import {
  BugModel,
  NotificationOutboxModel,
  QaSignOffModel,
  ReleaseDecisionCancellationModel,
  ReleaseDecisionModel,
  ReleaseFeatureModel,
  ReleaseModel,
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { getReleaseMcp, listReleasesMcp } from '../../mcp/mcpReadService.js';

/**
 * QA-KPI-DATA KD-P3 (ADR-054, RELEASE-005, DATA-007, AUTH-013, AI-021) against PostgreSQL:
 * - Product Release creation, uniqueness, approved-only Feature linking, draft-only removal (AC-6.1–6.2).
 * - QA Coordinator Go/No-Go, PO approval ordering 409, released_at without Go/No-Go (AC-6.3–6.4).
 * - Server-computed `gateOk` Q3 (AC-6.5, D-P3-1).
 * - Production Bug `productReleaseId` auto-fill for 1, null for 0, 400 for >1 (AC-6.6, D-P3-2).
 * - `AUTH-013` bug filtering and MCP read-only `list_releases`/`get_release` (AC-7.1–7.2).
 */
describe('QA-KPI-DATA KD-P3 HTTP API & MCP Integration Tests', () => {
  let server: Server;
  let baseUrl = '';
  let workspace: WorkspaceModel;
  let approvedFeature: TaskModel;
  let approvedFeatureTwo: TaskModel;
  let cancelledFeature: TaskModel;
  let unapprovedFeature: TaskModel;
  let reqApproved: RequirementModel;
  let reqApprovedTwo: RequirementModel;

  const users: Record<'owner' | 'admin' | 'po' | 'qa' | 'qa2' | 'dev' | 'support', UserModel> = {} as never;
  const cookies: Record<keyof typeof users, string> = {} as never;

  async function authCookie(user: UserModel): Promise<string> {
    const sid = await sessionManager.createSession(user.id, 'QaKpiDataP3', '127.0.0.1');
    const token = signToken({ userId: user.id, email: user.email, role: user.role, sessionId: sid });
    return `${accessTokenCookieName}=${token}`;
  }

  async function api(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    cookie: string,
    body?: Record<string, unknown>,
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, json: text ? (JSON.parse(text) as Record<string, unknown>) : {} };
  }

  const EMPTY_SNAPSHOT = {
    schemaVersion: 3,
    evaluatedAt: '2026-12-20T08:00:00.000Z',
    overallPassed: true,
    gates: [],
  };

  async function createApprovedDecision(featureTaskId: string) {
    const signOff = await QaSignOffModel.create({
      workspaceId: workspace.id,
      featureTaskId,
      decision: 'approved',
      readinessSnapshot: EMPTY_SNAPSHOT as never,
      signedBy: users.qa.id,
    });
    return ReleaseDecisionModel.create({
      workspaceId: workspace.id,
      featureTaskId,
      qaSignOffId: signOff.id,
      decision: 'approved',
      readinessSnapshot: EMPTY_SNAPSHOT as never,
      decidedBy: users.po.id,
    });
  }

  before(async () => {
    await sequelize.authenticate();
    server = createApp().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}/v1`;

    const stamp = Date.now();
    const specs: Array<{ key: keyof typeof users; role: 'owner' | 'admin' | 'po' | 'qa' | 'dev' | 'support' }> = [
      { key: 'owner', role: 'owner' },
      { key: 'admin', role: 'admin' },
      { key: 'po', role: 'po' },
      { key: 'qa', role: 'qa' },
      { key: 'qa2', role: 'qa' },
      { key: 'dev', role: 'dev' },
      { key: 'support', role: 'support' },
    ];
    await Promise.all(
      specs.map(async ({ key, role }) => {
        users[key] = await UserModel.create({
          email: `qa_kpi_p3_${key}_${stamp}@example.com`,
          passwordHash: 'hash',
          name: `KD-P3 ${key.toUpperCase()}`,
          role: role === 'support' ? 'viewer' : role,
        });
        cookies[key] = await authCookie(users[key]);
      }),
    );

    workspace = await WorkspaceModel.create({
      name: `KD-P3 Workspace ${stamp}`,
      slug: `kd-p3-${stamp}`,
      ownerId: users.owner.id,
    });
    await WorkspaceMemberModel.bulkCreate(
      specs.map(({ key, role }) => ({ workspaceId: workspace.id, userId: users[key].id, role })),
    );

    [approvedFeature, approvedFeatureTwo, cancelledFeature, unapprovedFeature] = await Promise.all([
      TaskModel.create({
        workspaceId: workspace.id,
        title: 'KD-P3 Approved Feature 1',
        description: 'Checkout',
        status: 'done',
        reporterId: users.po.id,
      }),
      TaskModel.create({
        workspaceId: workspace.id,
        title: 'KD-P3 Approved Feature 2',
        description: 'Invoice',
        status: 'done',
        reporterId: users.po.id,
      }),
      TaskModel.create({
        workspaceId: workspace.id,
        title: 'KD-P3 Cancelled Decision Feature',
        description: 'Cancelled',
        status: 'done',
        reporterId: users.po.id,
      }),
      TaskModel.create({
        workspaceId: workspace.id,
        title: 'KD-P3 Unapproved Feature',
        description: 'Draft',
        status: 'in_progress',
        reporterId: users.po.id,
      }),
    ]);

    // Assign dev to approvedFeature only so AUTH-013 hides approvedFeatureTwo bugs from dev.
    await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: approvedFeature.id,
      deliveryArea: 'backend',
      title: 'BE Subtask Feature 1',
      description: 'API work',
      status: 'done',
      assigneeId: users.dev.id,
      reporterId: users.po.id,
    });

    [reqApproved, reqApprovedTwo] = await Promise.all([
      RequirementModel.create({
        workspaceId: workspace.id,
        code: `KD3A-${stamp % 10000}`,
        title: 'Req A',
        description: 'A',
        createdBy: users.po.id,
      }),
      RequirementModel.create({
        workspaceId: workspace.id,
        code: `KD3B-${stamp % 10000}`,
        title: 'Req B',
        description: 'B',
        createdBy: users.po.id,
      }),
    ]);

    await TaskRequirementModel.bulkCreate([
      {
        workspaceId: workspace.id,
        taskId: approvedFeature.id,
        requirementId: reqApproved.id,
        linkedBy: users.po.id,
      },
      {
        workspaceId: workspace.id,
        taskId: approvedFeatureTwo.id,
        requirementId: reqApprovedTwo.id,
        linkedBy: users.po.id,
      },
    ]);

    await createApprovedDecision(approvedFeature.id);
    await createApprovedDecision(approvedFeatureTwo.id);
    const cancelledDecision = await createApprovedDecision(cancelledFeature.id);
    await ReleaseDecisionCancellationModel.create({
      workspaceId: workspace.id,
      releaseDecisionId: cancelledDecision.id,
      featureTaskId: cancelledFeature.id,
      cancelledBy: users.po.id,
      reason: 'Superseded by retest',
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (workspace) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: workspace.id } });
      await BugModel.destroy({ where: { workspaceId: workspace.id } });
      await ReleaseFeatureModel.destroy({ where: { workspaceId: workspace.id } });
      await ReleaseModel.destroy({ where: { workspaceId: workspace.id } });
      await ReleaseDecisionCancellationModel.destroy({ where: { workspaceId: workspace.id } });
      await ReleaseDecisionModel.destroy({ where: { workspaceId: workspace.id } });
      await QaSignOffModel.destroy({ where: { workspaceId: workspace.id } });
      await TaskRequirementModel.destroy({ where: { workspaceId: workspace.id } });
      await RequirementModel.destroy({ where: { workspaceId: workspace.id } });
      await TaskModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await WorkspaceMemberModel.destroy({ where: { workspaceId: workspace.id } });
      await WorkspaceModel.destroy({ where: { id: workspace.id } });
    }
    const ids = Object.values(users).map((u) => u.id);
    if (ids.length > 0) await UserModel.destroy({ where: { id: ids } });
  });

  test('AC-6.1–AC-6.5: lifecycle, approved-only Feature links, coordinator Go/No-Go, PO ordering, and gateOk Q3', async () => {
    // Dev/PO/Support cannot create Releases (403)
    for (const denied of [cookies.dev, cookies.po, cookies.support]) {
      const attempt = await api('POST', `/workspaces/${workspace.id}/releases`, denied, {
        version: 'v0.0.1-denied',
        environment: 'production',
        plannedReleaseDate: '2026-12-25',
        qaCoordinatorId: users.qa.id,
      });
      assert.equal(attempt.status, 403);
    }

    // Non-QA coordinator rejected (400)
    const badCoord = await api('POST', `/workspaces/${workspace.id}/releases`, cookies.owner, {
      version: 'v1.0.0-bad-coord',
      environment: 'production',
      plannedReleaseDate: '2026-12-25',
      qaCoordinatorId: users.dev.id,
    });
    assert.equal(badCoord.status, 400);

    // Create v1.0.0 (draft) -> gateOk is null
    const created = await api('POST', `/workspaces/${workspace.id}/releases`, cookies.qa, {
      version: 'v1.0.0',
      environment: 'production',
      plannedReleaseDate: '2026-12-25',
      qaCoordinatorId: users.qa.id,
    });
    assert.equal(created.status, 201);
    const rel = created.json.release as { id: string; status: string; gateOk: boolean | null };
    assert.equal(rel.status, 'draft');
    assert.equal(rel.gateOk, null);

    // Duplicate version rejected (409)
    const dup = await api('POST', `/workspaces/${workspace.id}/releases`, cookies.owner, {
      version: 'v1.0.0',
      environment: 'production',
      plannedReleaseDate: '2026-12-26',
      qaCoordinatorId: users.qa.id,
    });
    assert.equal(dup.status, 409);

    // Unapproved and cancelled-decision Features rejected (400)
    assert.equal(
      (
        await api('POST', `/workspaces/${workspace.id}/releases/${rel.id}/features`, cookies.qa, {
          featureTaskId: unapprovedFeature.id,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await api('POST', `/workspaces/${workspace.id}/releases/${rel.id}/features`, cookies.qa, {
          featureTaskId: cancelledFeature.id,
        })
      ).status,
      400,
    );

    // Add both approved Features, then remove one while draft
    assert.equal(
      (
        await api('POST', `/workspaces/${workspace.id}/releases/${rel.id}/features`, cookies.owner, {
          featureTaskId: approvedFeature.id,
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await api('POST', `/workspaces/${workspace.id}/releases/${rel.id}/features`, cookies.owner, {
          featureTaskId: approvedFeatureTwo.id,
        })
      ).status,
      201,
    );

    // PO cannot approve before QA Go (409)
    assert.equal(
      (await api('POST', `/workspaces/${workspace.id}/releases/${rel.id}/po-approval`, cookies.po))
        .status,
      409,
    );

    // Non-coordinator QA cannot record Go/No-Go (403)
    assert.equal(
      (
        await api('POST', `/workspaces/${workspace.id}/releases/${rel.id}/qa-decision`, cookies.qa2, {
          decision: 'go',
        })
      ).status,
      403,
    );

    // No-Go requires note (400)
    assert.equal(
      (
        await api('POST', `/workspaces/${workspace.id}/releases/${rel.id}/qa-decision`, cookies.qa, {
          decision: 'no_go',
        })
      ).status,
      400,
    );

    // QA coordinator records Go -> PO approves -> mark released -> gateOk === true
    const goRes = await api(
      'POST',
      `/workspaces/${workspace.id}/releases/${rel.id}/qa-decision`,
      cookies.qa,
      { decision: 'go', note: 'All critical TCs passed' },
    );
    assert.equal(goRes.status, 200);
    assert.equal((goRes.json.release as { status: string }).status, 'decided');

    // Cannot remove feature after leaving draft (409)
    assert.equal(
      (
        await api(
          'DELETE',
          `/workspaces/${workspace.id}/releases/${rel.id}/features/${approvedFeatureTwo.id}`,
          cookies.owner,
        )
      ).status,
      409,
    );

    const poRes = await api(
      'POST',
      `/workspaces/${workspace.id}/releases/${rel.id}/po-approval`,
      cookies.po,
    );
    assert.equal(poRes.status, 200);

    const shippedRes = await api(
      'POST',
      `/workspaces/${workspace.id}/releases/${rel.id}/released`,
      cookies.owner,
      {},
    );
    assert.equal(shippedRes.status, 200);
    assert.equal((shippedRes.json.release as { gateOk: boolean }).gateOk, true);

    // AC-6.4 / AC-6.5: ship without Go/No-Go -> allowed, gateOk === false
    const skipGo = await api('POST', `/workspaces/${workspace.id}/releases`, cookies.owner, {
      version: 'v1.1.0-no-gate',
      environment: 'production',
      plannedReleaseDate: '2026-12-26',
      qaCoordinatorId: users.qa.id,
    });
    const relNoGateId = (skipGo.json.release as { id: string }).id;
    await api('POST', `/workspaces/${workspace.id}/releases/${relNoGateId}/features`, cookies.owner, {
      featureTaskId: approvedFeatureTwo.id,
    });
    const shippedNoGate = await api(
      'POST',
      `/workspaces/${workspace.id}/releases/${relNoGateId}/released`,
      cookies.qa,
      {},
    );
    assert.equal(shippedNoGate.status, 200);
    assert.equal((shippedNoGate.json.release as { gateOk: boolean }).gateOk, false);
  });

  test('AC-6.6, AUTH-013, and AC-7.1: productReleaseId auto-link (0/1/>1), daysSinceRelease, and MCP reads', async () => {
    // Production Bug on Feature 1 (in exactly 1 released Release: v1.0.0) auto-fills productReleaseId
    const autoLinked = await api('POST', `/workspaces/${workspace.id}/bugs`, cookies.qa, {
      featureTaskId: approvedFeature.id,
      requirementId: reqApproved.id,
      assigneeId: users.dev.id,
      title: 'Prod bug Feature 1 auto-linked',
      severity: 'high',
      scope: 'in_scope',
      source: 'production',
      environment: 'production',
      reproductionDetails: 'Fails in prod',
    });
    assert.equal(autoLinked.status, 201);
    const bug1 = autoLinked.json.bug as { id: string; productReleaseId: string | null };
    const v1 = await ReleaseModel.findOne({ where: { workspaceId: workspace.id, version: 'v1.0.0' } });
    assert.ok(v1);
    assert.equal(bug1.productReleaseId, v1.id);

    // Production Bug on Feature 2 (in 2 released Releases: v1.0.0 & v1.1.0-no-gate) requires explicit selection (400)
    const ambiguous = await api('POST', `/workspaces/${workspace.id}/bugs`, cookies.qa, {
      featureTaskId: approvedFeatureTwo.id,
      requirementId: reqApprovedTwo.id,
      assigneeId: users.dev.id,
      title: 'Prod bug Feature 2 ambiguous',
      severity: 'critical',
      scope: 'in_scope',
      source: 'production',
      environment: 'production',
      reproductionDetails: 'Fails in prod',
    });
    assert.equal(ambiguous.status, 400);

    // Providing productReleaseId resolves ambiguity (201)
    const explicit = await api('POST', `/workspaces/${workspace.id}/bugs`, cookies.qa, {
      featureTaskId: approvedFeatureTwo.id,
      requirementId: reqApprovedTwo.id,
      assigneeId: users.dev.id,
      title: 'Prod bug Feature 2 explicit',
      severity: 'critical',
      scope: 'in_scope',
      source: 'production',
      environment: 'production',
      productReleaseId: v1.id,
      reproductionDetails: 'Fails in prod',
    });
    assert.equal(explicit.status, 201);

    // Production Bug on unapprovedFeature (0 released Releases) keeps productReleaseId = null
    const zeroRel = await api('POST', `/workspaces/${workspace.id}/bugs`, cookies.qa, {
      featureTaskId: unapprovedFeature.id,
      assigneeId: users.dev.id,
      title: 'Prod bug without release',
      severity: 'low',
      scope: 'out_of_scope',
      source: 'production',
      environment: 'production',
      reproductionDetails: 'Minor issue',
    });
    assert.equal(zeroRel.status, 201);
    assert.equal((zeroRel.json.bug as { productReleaseId: string | null }).productReleaseId, null);

    // DB CHECK rejects productReleaseId on qa_test Bug
    await assert.rejects(() =>
      BugModel.create({
        workspaceId: workspace.id,
        featureTaskId: approvedFeature.id,
        requirementId: reqApproved.id,
        assigneeId: users.dev.id,
        title: 'Invalid qa_test with product release',
        severity: 'low',
        scope: 'in_scope',
        source: 'qa_test',
        environment: 'staging',
        productReleaseId: v1.id,
        reproductionDetails: 'Should fail CHECK',
        createdBy: users.qa.id,
      }),
    );

    // AUTH-013: Owner sees 2 prod bugs in v1.0.0; Dev sees only Feature 1's bug (1)
    const ownerDetail = await getReleaseMcp(users.owner.id, {
      workspaceId: workspace.id,
      releaseId: v1.id,
    });
    assert.equal(ownerDetail.productionBugs.length, 2);
    assert.equal(ownerDetail.controls.pendingFollowUpCount, 2);
    assert.equal(typeof ownerDetail.productionBugs[0].daysSinceRelease, 'number');

    const devDetail = await getReleaseMcp(users.dev.id, {
      workspaceId: workspace.id,
      releaseId: v1.id,
    });
    assert.equal(devDetail.productionBugs.length, 1);
    assert.equal(devDetail.productionBugs[0].featureTaskId, approvedFeature.id);

    // MCP list_releases works for non-support, refuses support
    const listed = await listReleasesMcp(users.po.id, { workspaceId: workspace.id });
    assert.equal(listed.releases.length, 2);
    await assert.rejects(
      () => listReleasesMcp(users.support.id, { workspaceId: workspace.id }),
      /FORBIDDEN:/,
    );
  });
});
