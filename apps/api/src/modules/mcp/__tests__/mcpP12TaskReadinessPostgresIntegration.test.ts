import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import {
  MCP_AGENT_FORBIDDEN_INPUT_FIELDS,
  MCP_P12_TOOL_VISIBILITY,
  TASK_DESCRIPTION_MAX_LENGTH,
  type FeatureHandoffPage,
  type FeatureReadinessBaselineSnapshot,
  type FeatureReadinessState,
  type McpCompleteQaReviewResult,
  type McpListTaskLinksResult,
  type RemindPoResponse,
  type RequirementFinding,
  type RequirementFindingState,
  type SubtaskAcceptanceChecksResponse,
  type Task,
  type TaskComment,
  type TaskLink,
  type TaskListResponse,
  type TaskRelation,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
  FeatureReadinessBaselineModel,
  FeatureReadinessBaselineRequirementModel,
  NotificationOutboxModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  RequirementFindingClarificationModel,
  RequirementFindingModel,
  RequirementFindingStatusEventModel,
  RequirementFindingTriageDecisionModel,
  RequirementFindingTriagePositionModel,
  RequirementModel,
  SubtaskAcceptanceCheckModel,
  TaskActivityModel,
  TaskCommentModel,
  TaskCreationPermissionModel,
  TaskDocumentModel,
  TaskLinkModel,
  TaskModel,
  TaskRelationModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  TestResultEvidenceManifestModel,
  TestResultEvidenceModel,
  TestResultModel,
  TestRunModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { addTaskLinkMcp, remindPoMcp, updateTaskLinkMcp } from '../mcpWriteService.js';

const COOKIE_SECRET = 'p12-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54812/callback';

const P12_READ_TOOLS = [
  'list_tasks',
  'get_acceptance_checks',
  'list_task_links',
  'get_feature_readiness',
  'list_readiness_findings',
  'get_feature_handoffs',
] as const;

class Jar {
  private cookies = new Map<string, string>();
  store(res: Response) {
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) this.cookies.set(pair.slice(0, idx), pair.slice(idx + 1));
    }
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }
}

function extractCsrf(page: string): string {
  const match = /name="_csrf" value="([^"]+)"/.exec(page);
  assert.ok(match, 'expected hidden _csrf input');
  return match[1];
}

function pkce() {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

function parseToolJson<T>(result: {
  isError?: boolean;
  content: Array<{ type: string; text?: string }>;
}): T {
  assert.notEqual(result.isError, true, `unexpected tool error: ${result.content[0]?.text}`);
  const text = result.content[0]?.text;
  assert.equal(typeof text, 'string');
  return JSON.parse(text!) as T;
}

describe('MCP P12 Task, Links & Readiness Pack PostgreSQL integration (REQ-12, K10=a, K6, AUTH-013, AUTH-016, AI-021)', () => {
  let server: Server;
  let baseUrl: string;
  let apiBaseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let clientId = '';

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devBeUser: UserModel;
  let otherDevUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;

  let ownerToken: string;
  let poToken: string;
  let devBeToken: string;
  let qaToken: string;
  let supportToken: string;

  let primaryWs: WorkspaceModel;
  let secondaryWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;
  let targetFolder: WorkFolderModel;

  let featureTask: TaskModel;
  let teamFeatureTask: TaskModel;
  let relationTargetFeature: TaskModel;
  let secondaryWsFeature: TaskModel;
  let archivedFeature: TaskModel;
  let devBeSubtask: TaskModel;
  let qaSubtask: TaskModel;
  let teamOtherDevSubtask: TaskModel;

  let reqRow: RequirementModel;
  let acRow: AcceptanceCriterionModel;
  let seededComment: TaskCommentModel;
  let seededLink: TaskLinkModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P12-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p12-${randomBytes(6).toString('hex')}`,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: resourceUrl,
    });

    const go = async (url: string, init: RequestInit = {}) => {
      const res = await fetch(new URL(url, baseUrl), {
        ...init,
        redirect: 'manual',
        headers: { ...(init.headers ?? {}), cookie: jar.header() },
      });
      jar.store(res);
      return res;
    };

    let res = await go(`/oauth/auth?${authParams}`);
    let callbackUrl: URL | undefined;
    for (let hop = 0; hop < 10; hop += 1) {
      const location = res.headers.get('location');
      assert.ok(location, `hop ${hop}: expected redirect, got ${res.status}`);
      if (location.startsWith('http://127.0.0.1:54812/')) {
        callbackUrl = new URL(location);
        break;
      }
      const match = /\/oauth\/interaction\/([^/?]+)$/.exec(new URL(location, baseUrl).pathname);
      if (match) {
        createdUids.push(match[1]);
        const page = await (await go(location)).text();
        const csrf = extractCsrf(page);
        if (page.includes('/confirm') && !page.includes('/login')) {
          res = await go(`/oauth/interaction/${match[1]}/confirm`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
            body: new URLSearchParams({ _csrf: csrf }),
          });
        } else {
          res = await go(`/oauth/interaction/${match[1]}/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
            body: new URLSearchParams({ _csrf: csrf, email: user.email, password }),
          });
        }
        continue;
      }
      res = await go(location);
    }
    assert.ok(callbackUrl, 'OAuth flow did not reach callback');

    const tokenRes = await fetch(`${issuerUrl}/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: callbackUrl.searchParams.get('code')!,
        redirect_uri: REDIRECT_USED,
        client_id: clientId,
        code_verifier: verifier,
        resource: resourceUrl,
      }),
    });
    assert.equal(tokenRes.status, 200);
    return ((await tokenRes.json()) as { access_token: string }).access_token;
  }

  async function apiGet<T>(user: UserModel, path: string): Promise<T> {
    const sid = await sessionManager.createSession(user.id, 'P12 Parity', '127.0.0.1');
    const cookie = `${accessTokenCookieName}=${signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId: sid,
    })}`;
    const res = await fetch(`${apiBaseUrl}${path}`, { headers: { cookie } });
    const text = await res.text();
    assert.equal(res.status, 200, `REST GET ${path} -> ${res.status}: ${text}`);
    return JSON.parse(text) as T;
  }

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
    mode: 'legacy' | { pin: '2026-07-28' } = { pin: '2026-07-28' },
  ): Promise<T> {
    const client = new Client(
      { name: 'p12-integration-client', version: '1.0.0' },
      { versionNegotiation: { mode } },
    );
    const transport = new StreamableHTTPClientTransport(new URL(resourceUrl), {
      authProvider: { token: async () => accessToken },
    });
    await client.connect(transport);
    try {
      return await fn(client);
    } finally {
      await client.close();
    }
  }

  before(async () => {
    const target = new URL(env.DATABASE_URL);
    assert.equal(env.NODE_ENV, 'test');
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
    assert.match(target.pathname, /test/);
    await sequelize.authenticate();

    const tmpSrv = express().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => tmpSrv.once('listening', resolve));
    const port = (tmpSrv.address() as AddressInfo).port;
    await new Promise<void>((resolve) => tmpSrv.close(() => resolve()));

    baseUrl = `http://localhost:${port}`;
    apiBaseUrl = `${baseUrl}/v1`;
    resourceUrl = `${baseUrl}/mcp`;
    issuerUrl = `${baseUrl}/oauth`;

    process.env.MCP_OAUTH_ENABLED = 'true';
    process.env.MCP_OAUTH_RESOURCE_URL = resourceUrl;
    process.env.MCP_OAUTH_ISSUER_URL = issuerUrl;
    process.env.MCP_OAUTH_COOKIE_SECRET = COOKIE_SECRET;
    process.env.MCP_OAUTH_STORE = 'postgres';
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    process.env.MCP_OAUTH_SIGNING_JWK = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'p12-test-es256',
    });

    env.MCP_OAUTH_ENABLED = true;
    env.MCP_OAUTH_RESOURCE_URL = resourceUrl;
    env.MCP_OAUTH_ISSUER_URL = issuerUrl;
    env.MCP_OAUTH_COOKIE_SECRET = COOKIE_SECRET;
    env.MCP_OAUTH_STORE = 'postgres';
    env.MCP_OAUTH_SIGNING_JWK = process.env.MCP_OAUTH_SIGNING_JWK;

    server = createApp().listen(port, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));

    const stamp = Date.now();
    const passwordHash = await bcrypt.hash(password, 4);
    [ownerUser, poUser, devBeUser, otherDevUser, qaUser, supportUser] = await Promise.all([
      UserModel.create({
        email: `mcp_p12_owner_${stamp}@example.com`,
        passwordHash,
        name: 'P12 Owner',
        role: 'owner',
      }),
      UserModel.create({
        email: `mcp_p12_po_${stamp}@example.com`,
        passwordHash,
        name: 'P12 PO',
        role: 'po',
      }),
      UserModel.create({
        email: `mcp_p12_dev_be_${stamp}@example.com`,
        passwordHash,
        name: 'P12 Dev BE',
        role: 'dev',
      }),
      UserModel.create({
        email: `mcp_p12_dev_other_${stamp}@example.com`,
        passwordHash,
        name: 'P12 Other Dev',
        role: 'dev',
      }),
      UserModel.create({
        email: `mcp_p12_qa_${stamp}@example.com`,
        passwordHash,
        name: 'P12 QA',
        role: 'qa',
      }),
      UserModel.create({
        email: `mcp_p12_support_${stamp}@example.com`,
        passwordHash,
        name: 'P12 Support',
        role: 'viewer',
      }),
    ]);

    [primaryWs, secondaryWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P12 Primary Workspace',
        slug: `p12-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P12 Secondary Workspace',
        slug: `p12-secondary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P12 Archived Workspace',
        slug: `p12-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    [primaryFolder, targetFolder] = await Promise.all([
      WorkFolderModel.create({
        workspaceId: primaryWs.id,
        name: 'P12 Sprint Folder',
        position: 0,
        createdBy: ownerUser.id,
      }),
      WorkFolderModel.create({
        workspaceId: primaryWs.id,
        name: 'P12 Target Release Folder',
        position: 1,
        createdBy: ownerUser.id,
      }),
    ]);

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: otherDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: secondaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
    ]);

    await WorkspaceMemberSpecialtyModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: memberships[2]!.id,
        specialty: 'backend',
        createdBy: ownerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: memberships[3]!.id,
        specialty: 'backend',
        createdBy: ownerUser.id,
      },
    ]);

    [featureTask, teamFeatureTask, relationTargetFeature, secondaryWsFeature, archivedFeature] =
      await Promise.all([
        TaskModel.create({
          workspaceId: primaryWs.id,
          folderId: primaryFolder.id,
          title: 'P12 Checkout Idempotency Feature',
          status: 'todo',
          priority: 'high',
          reporterId: poUser.id,
          startDate: '2026-12-01',
          dueDate: '2026-12-30',
        }),
        TaskModel.create({
          workspaceId: primaryWs.id,
          folderId: primaryFolder.id,
          title: 'P12 Team Unrelated Feature',
          status: 'todo',
          priority: 'medium',
          reporterId: poUser.id,
        }),
        TaskModel.create({
          workspaceId: primaryWs.id,
          folderId: primaryFolder.id,
          title: 'P12 Relation Target Feature',
          status: 'todo',
          priority: 'low',
          reporterId: poUser.id,
        }),
        TaskModel.create({
          workspaceId: secondaryWs.id,
          title: 'P12 Secondary WS Feature',
          status: 'todo',
          priority: 'medium',
          reporterId: ownerUser.id,
        }),
        TaskModel.create({
          workspaceId: archivedWs.id,
          title: 'P12 Archived Feature',
          status: 'todo',
          priority: 'low',
          reporterId: ownerUser.id,
        }),
      ]);

    [devBeSubtask, qaSubtask, teamOtherDevSubtask] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: featureTask.id,
        title: 'BE Checkout Idempotency',
        deliveryArea: 'backend',
        effort: 'm',
        status: 'in_progress',
        priority: 'high',
        assignmentMode: 'assigned',
        assigneeId: devBeUser.id,
        reporterId: poUser.id,
        startDate: '2026-12-02',
        dueDate: '2026-12-10',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: featureTask.id,
        title: 'QA Checkout Verification',
        deliveryArea: 'qa',
        effort: 's',
        status: 'in_progress',
        priority: 'medium',
        assignmentMode: 'assigned',
        assigneeId: qaUser.id,
        reporterId: poUser.id,
        startDate: '2026-12-11',
        dueDate: '2026-12-15',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: teamFeatureTask.id,
        title: 'Other Dev Team Subtask',
        deliveryArea: 'backend',
        effort: 's',
        status: 'todo',
        priority: 'medium',
        assignmentMode: 'assigned',
        assigneeId: otherDevUser.id,
        reporterId: poUser.id,
      }),
    ]);

    reqRow = await RequirementModel.create({
      workspaceId: primaryWs.id,
      code: `REQ-P12-${stamp}`,
      title: 'Checkout idempotency guarantee',
      description: 'Repeated POST returns original result without double charge.',
      status: 'active',
      createdBy: poUser.id,
    });
    acRow = await AcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      requirementId: reqRow.id,
      sequence: 1,
      text: 'Duplicate idempotency key returns original receipt.',
      status: 'active',
      createdBy: poUser.id,
    });

    await TaskRequirementModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: featureTask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: devBeSubtask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: qaSubtask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
    ]);

    await SubtaskAcceptanceCheckModel.create({
      workspaceId: primaryWs.id,
      taskId: devBeSubtask.id,
      acceptanceCriterionId: acRow.id,
      checkedBy: devBeUser.id,
    });

    seededLink = await TaskLinkModel.create({
      workspaceId: primaryWs.id,
      taskId: featureTask.id,
      title: 'Figma Checkout Wireframe',
      url: 'https://www.figma.com/file/p12-checkout',
      linkType: 'figma',
      sortOrder: 0,
      createdBy: poUser.id,
    });

    seededComment = await TaskCommentModel.create({
      workspaceId: primaryWs.id,
      taskId: featureTask.id,
      authorId: devBeUser.id,
      body: 'Handoff to QA: initial API endpoint ready.',
      handoffKind: 'ready_for_qa',
    });

    // Seed Product Brief + Readiness Baseline + Passing Test Execution + Manifest so complete_qa_review passes QA gates
    const brief = await QaDocumentModel.create({
      workspaceId: primaryWs.id,
      title: 'P12 Checkout Product Brief',
      docType: 'product_brief',
      status: 'approved',
      createdBy: poUser.id,
      ownerId: poUser.id,
      currentVersion: 1,
    });
    const briefVersion = await QaDocumentVersionModel.create({
      workspaceId: primaryWs.id,
      documentId: brief.id,
      version: 1,
      title: brief.title,
      contentMarkdown: 'Approved product brief for P12 Checkout.',
      createdBy: poUser.id,
    });
    await TaskDocumentModel.create({
      workspaceId: primaryWs.id,
      taskId: featureTask.id,
      documentId: brief.id,
      linkType: 'primary_prd',
      linkedBy: poUser.id,
    });
    const baselineSnapshot: FeatureReadinessBaselineSnapshot = {
      schemaVersion: 1,
      capturedAt: new Date().toISOString(),
      productBrief: {
        documentId: brief.id,
        title: brief.title,
        versionId: briefVersion.id,
        version: 1,
        status: 'approved',
      },
      requirements: [
        {
          id: reqRow.id,
          code: reqRow.code,
          title: reqRow.title,
          description: reqRow.description ?? null,
          url: reqRow.url ?? null,
          status: 'active',
          updatedAt: reqRow.updatedAt.toISOString(),
          acceptanceCriteria: [
            {
              id: acRow.id,
              sequence: acRow.sequence,
              code: `AC-${acRow.sequence}`,
              text: acRow.text,
              status: 'active',
              updatedAt: acRow.updatedAt.toISOString(),
            },
          ],
        },
      ],
      reviewIds: { dev: null, qa: null },
    };
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: featureTask.id,
      sequence: 1,
      productBriefVersionId: briefVersion.id,
      snapshot: baselineSnapshot,
      establishedBy: ownerUser.id,
    });
    await FeatureReadinessBaselineRequirementModel.create({
      workspaceId: primaryWs.id,
      baselineId: baseline.id,
      requirementId: reqRow.id,
    });

    const testCase = await TestCaseModel.create({
      workspaceId: primaryWs.id,
      title: 'Checkout idempotency replay',
      description: 'Replay returns same receipt.',
      testType: 'integration',
      priority: 'high',
      status: 'active',
      scenarioKind: 'positive',
      steps: ['POST checkout twice with same key'],
      expectedResult: 'Second response returns identical order id',
      createdBy: qaUser.id,
    });
    await TestCaseRequirementModel.create({
      workspaceId: primaryWs.id,
      testCaseId: testCase.id,
      requirementId: reqRow.id,
      linkedBy: qaUser.id,
    });
    const tcVersion = await TestCaseVersionModel.create({
      workspaceId: primaryWs.id,
      testCaseId: testCase.id,
      revision: 1,
      lifecycleStatus: 'active',
      definitionSnapshot: {
        title: testCase.title,
        description: testCase.description,
        testType: testCase.testType,
        priority: testCase.priority,
        preconditions: null,
        steps: testCase.steps,
        expectedResult: testCase.expectedResult,
        testData: null,
        scenarioKind: testCase.scenarioKind,
        requirementIds: [reqRow.id],
      },
      authoredBy: qaUser.id,
      publishedBy: qaUser.id,
      publishedAt: new Date(),
      origin: 'native_revision',
    });
    await TestCaseVersionAcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      testCaseVersionId: tcVersion.id,
      acceptanceCriterionId: acRow.id,
      mappingStatus: 'mapped',
      exclusionReason: null,
      mappedBy: qaUser.id,
    });
    const cycle = await QaTestCycleModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: featureTask.id,
      qaSubtaskId: qaSubtask.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: `commit:p12-${stamp}`,
      build: `1.0.0-${stamp}`,
      environment: 'staging',
      ownerQaId: qaUser.id,
      status: 'in_progress',
    });
    const run = await TestRunModel.create({
      workspaceId: primaryWs.id,
      testCaseId: testCase.id,
      testCaseVersionId: tcVersion.id,
      featureTaskId: featureTask.id,
      qaSubtaskId: qaSubtask.id,
      testCycleId: cycle.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: cycle.candidateFingerprint,
      build: cycle.build,
      environment: cycle.environment,
      status: 'completed',
      executorId: qaUser.id,
      completedAt: new Date(),
    });
    const passedResult = await TestResultModel.create({
      workspaceId: primaryWs.id,
      testRunId: run.id,
      status: 'passed',
      executorId: qaUser.id,
      actualResult: 'Same receipt returned with zero duplicate charge.',
    });
    await TestResultEvidenceManifestModel.create({
      workspaceId: primaryWs.id,
      testResultId: passedResult.id,
      sequence: 1,
      kind: 'initial',
      itemCount: 1,
      imageCount: 1,
      videoCount: 0,
      readyCount: 1,
      evidenceSnapshot: [
        {
          id: randomBytes(16).toString('hex'),
          kind: 'link',
          url: 'https://vimeo.com/123456789',
          mediaKind: 'image',
        },
      ],
      sealedBy: qaUser.id,
    });

    const reg = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P12 Task & Readiness Client',
        redirect_uris: [REDIRECT_REGISTERED],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: 'mcp',
      }),
    });
    assert.equal(reg.status, 201);
    clientId = ((await reg.json()) as { client_id: string }).client_id;

    [ownerToken, poToken, devBeToken, qaToken, supportToken] = await Promise.all([
      mintToken(ownerUser),
      mintToken(poUser),
      mintToken(devBeUser),
      mintToken(qaUser),
      mintToken(supportUser),
    ]);
  });

  after(async () => {
    process.env = saved;
    Object.assign(env, savedEnvConfig);
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    const wsIds = [primaryWs?.id, secondaryWs?.id, archivedWs?.id].filter(Boolean);
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devBeUser?.id,
      otherDevUser?.id,
      qaUser?.id,
      supportUser?.id,
    ].filter(Boolean);

    if (clientId || userIds.length > 0 || createdUids.length > 0) {
      await sequelize.query(
        `DELETE FROM public.mcp_oauth_store
         WHERE id = $1
            OR payload->>'clientId' = $1
            OR payload->>'accountId' = ANY($2::text[])
            OR grant_id IN (
              SELECT id FROM public.mcp_oauth_store
              WHERE model = 'Grant' AND payload->>'accountId' = ANY($2::text[])
            )
            OR uid = ANY($3::text[])`,
        { bind: [clientId ?? '', userIds, createdUids], logging: false },
      );
    }

    if (wsIds.length > 0) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await RequirementFindingStatusEventModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await RequirementFindingTriageDecisionModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await RequirementFindingTriagePositionModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await RequirementFindingClarificationModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await RequirementFindingModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestResultEvidenceManifestModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestResultEvidenceModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestResultModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestRunModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaTestCycleModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseVersionAcceptanceCriterionModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await TestCaseRequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureReadinessBaselineRequirementModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await FeatureReadinessBaselineModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await SubtaskAcceptanceCheckModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskRelationModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskLinkModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskCommentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskCreationPermissionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskRequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await AcceptanceCriterionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await RequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskModel.destroy({
        where: { workspaceId: wsIds, parentTaskId: { [Op.ne]: null } },
        force: true,
      });
      await TaskModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkFolderModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberSpecialtyModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberModel.unscoped().destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceModel.destroy({ where: { id: wsIds }, force: true });
    }
    if (userIds.length > 0) {
      await AuthSessionModel.destroy({ where: { userId: userIds } });
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('K4 role-filtered tools/list, K10=a, K6 exclusion, annotations, and AI-021 field bans for P12 tools', async () => {
    const inspectTools = (token: string) =>
      withMcpClient(token, async (client) => {
        const listed = await client.listTools();
        return new Map(listed.tools.map((tool) => [tool.name, tool]));
      });

    const [ownerMap, poMap, devMap, qaMap, supportMap] = await Promise.all([
      inspectTools(ownerToken),
      inspectTools(poToken),
      inspectTools(devBeToken),
      inspectTools(qaToken),
      inspectTools(supportToken),
    ]);

    assert.equal(ownerMap.size, 118);
    assert.equal(poMap.size, 91);
    assert.equal(devMap.size, 65);
    assert.equal(qaMap.size, 102);
    assert.equal(supportMap.size, 8);

    for (const readName of P12_READ_TOOLS) {
      assert.ok(ownerMap.has(readName));
      assert.ok(poMap.has(readName));
      assert.ok(devMap.has(readName));
      assert.ok(qaMap.has(readName));
      assert.ok(!supportMap.has(readName));
      assert.equal(devMap.get(readName)?.annotations?.readOnlyHint, true, `${readName} readOnlyHint`);
    }

    // K10 = a: Task Links write tools belong ONLY to Planners
    for (const plannerLinkTool of ['add_task_link', 'update_task_link']) {
      assert.ok(ownerMap.has(plannerLinkTool));
      assert.ok(poMap.has(plannerLinkTool));
      assert.ok(!devMap.has(plannerLinkTool), `Dev must not see ${plannerLinkTool} (K10=a)`);
      assert.ok(!qaMap.has(plannerLinkTool), `QA must not see ${plannerLinkTool}`);
    }

    assert.ok(qaMap.has('complete_qa_review'));
    assert.ok(!ownerMap.has('complete_qa_review'));
    assert.ok(!poMap.has('complete_qa_review'));
    assert.ok(!devMap.has('complete_qa_review'));

    // TASK-DESCRIPTION-LIMIT: the advertised schema carries the shared limit, not a copy of it.
    for (const taskTool of ['create_task', 'create_subtask', 'update_task']) {
      const properties = poMap.get(taskTool)?.inputSchema.properties as Record<string, unknown>;
      assert.match(
        JSON.stringify(properties.description),
        new RegExp(`"maxLength":${TASK_DESCRIPTION_MAX_LENGTH}\\b`),
        `${taskTool} description limit`,
      );
    }

    assert.ok(qaMap.has('create_task'));
    assert.ok(qaMap.has('remind_po'));
    assert.ok(!devMap.has('create_task'));
    assert.ok(!devMap.has('remind_po'));

    for (const plannerOnly of [
      'create_subtask',
      'move_task',
      'create_task_relation',
      'resolve_readiness_finding',
    ]) {
      assert.ok(poMap.has(plannerOnly));
      assert.ok(!devMap.has(plannerOnly));
      assert.ok(!qaMap.has(plannerOnly));
    }

    // K6 exclusion & AI-021 field bans on every P12 write tool
    for (const writeSpec of MCP_P12_TOOL_VISIBILITY) {
      assert.ok(!supportMap.has(writeSpec.name));
      const tool = qaMap.get(writeSpec.name) ?? poMap.get(writeSpec.name);
      assert.ok(tool, `expected ${writeSpec.name} registered for PO or QA`);
      assert.equal(tool.annotations?.readOnlyHint, false);
      assert.equal(tool.annotations?.destructiveHint, false);
      const props = Object.keys(
        (tool.inputSchema as { properties?: Record<string, unknown> })?.properties ?? {},
      );
      for (const forbidden of MCP_AGENT_FORBIDDEN_INPUT_FIELDS) {
        assert.ok(!props.includes(forbidden), `${writeSpec.name} must not accept ${forbidden}`);
      }
    }
    for (const allMaps of [ownerMap, poMap, devMap, qaMap]) {
      for (const toolName of allMaps.keys()) {
        assert.ok(!toolName.includes('governance'), `${toolName} violates K6`);
        assert.ok(!toolName.includes('delete'), `${toolName} violates K6`);
      }
    }
  });

  test('P12 read tools enforce AUTH-013 / ADR-043 and match REST endpoints', async () => {
    const [restTasks, restChecks, restLinks, restReadiness, restFindings, restHandoffs] =
      await Promise.all([
        apiGet<{ data: TaskListResponse }>(poUser, `/workspaces/${primaryWs.id}/tasks?rootOnly=true`),
        apiGet<{ data: SubtaskAcceptanceChecksResponse }>(
          devBeUser,
          `/workspaces/${primaryWs.id}/tasks/${devBeSubtask.id}/acceptance-checks`,
        ),
        apiGet<{ data: TaskLink[] }>(devBeUser, `/workspaces/${primaryWs.id}/tasks/${featureTask.id}/links`),
        apiGet<{ readiness: FeatureReadinessState }>(
          devBeUser,
          `/workspaces/${primaryWs.id}/features/${featureTask.id}/readiness`,
        ),
        apiGet<{ findingState: RequirementFindingState }>(
          devBeUser,
          `/workspaces/${primaryWs.id}/features/${featureTask.id}/readiness/findings`,
        ),
        apiGet<FeatureHandoffPage>(
          devBeUser,
          `/workspaces/${primaryWs.id}/features/${featureTask.id}/handoffs`,
        ),
      ]);

    await withMcpClient(poToken, async (poClient) => {
      const mcpTasks = parseToolJson<TaskListResponse>(
        (await poClient.callTool({
          name: 'list_tasks',
          arguments: { workspaceId: primaryWs.id, rootOnly: true },
        })) as never,
      );
      assert.deepEqual(
        mcpTasks.tasks.map((t) => t.id).sort(),
        restTasks.data.tasks.map((t) => t.id).sort(),
      );
    });

    await withMcpClient(devBeToken, async (devClient) => {
      const [checks, links, readiness, findings, handoffs] = await Promise.all([
        devClient
          .callTool({
            name: 'get_acceptance_checks',
            arguments: { workspaceId: primaryWs.id, taskId: devBeSubtask.id },
          })
          .then((res) => parseToolJson<SubtaskAcceptanceChecksResponse>(res as never)),
        devClient
          .callTool({
            name: 'list_task_links',
            arguments: { workspaceId: primaryWs.id, taskId: featureTask.id },
          })
          .then((res) => parseToolJson<McpListTaskLinksResult>(res as never)),
        devClient
          .callTool({
            name: 'get_feature_readiness',
            arguments: { workspaceId: primaryWs.id, featureTaskId: featureTask.id },
          })
          .then((res) => parseToolJson<FeatureReadinessState>(res as never)),
        devClient
          .callTool({
            name: 'list_readiness_findings',
            arguments: { workspaceId: primaryWs.id, featureTaskId: featureTask.id },
          })
          .then((res) => parseToolJson<RequirementFindingState>(res as never)),
        devClient
          .callTool({
            name: 'get_feature_handoffs',
            arguments: { workspaceId: primaryWs.id, featureTaskId: featureTask.id },
          })
          .then((res) => parseToolJson<FeatureHandoffPage>(res as never)),
      ]);

      assert.deepEqual(checks, restChecks.data);
      assert.deepEqual(links.links, restLinks.data);
      assert.equal(links.links[0]?.id, seededLink.id);
      assert.deepEqual(readiness, restReadiness.readiness);
      assert.deepEqual(findings, restFindings.findingState);
      assert.deepEqual(handoffs, restHandoffs);
      assert.equal(handoffs.items[0]?.id, seededComment.id);

      // AUTH-013: Dev cannot inspect unrelated Feature subtasks, assignees, checks, links, readiness, or handoffs
      const deniedCalls = await Promise.all([
        devClient.callTool({
          name: 'list_tasks',
          arguments: { workspaceId: primaryWs.id, parentTaskId: teamFeatureTask.id },
        }),
        devClient.callTool({
          name: 'list_tasks',
          arguments: { workspaceId: primaryWs.id, assigneeId: otherDevUser.id },
        }),
        devClient.callTool({
          name: 'get_acceptance_checks',
          arguments: { workspaceId: primaryWs.id, taskId: teamOtherDevSubtask.id },
        }),
        devClient.callTool({
          name: 'list_task_links',
          arguments: { workspaceId: primaryWs.id, taskId: teamFeatureTask.id },
        }),
        devClient.callTool({
          name: 'get_feature_readiness',
          arguments: { workspaceId: primaryWs.id, featureTaskId: teamFeatureTask.id },
        }),
        devClient.callTool({
          name: 'list_readiness_findings',
          arguments: { workspaceId: primaryWs.id, featureTaskId: teamFeatureTask.id },
        }),
        devClient.callTool({
          name: 'get_feature_handoffs',
          arguments: { workspaceId: primaryWs.id, featureTaskId: teamFeatureTask.id },
        }),
      ]);
      for (const denied of deniedCalls as Array<{
        isError?: boolean;
        content: Array<{ text?: string }>;
      }>) {
        assert.equal(denied.isError, true);
        assert.match(denied.content[0]?.text ?? '', /^FORBIDDEN:/);
      }
    });
  });

  test('P12 task CRUD, complete_qa_review, comment edit, relation (AUTH-016), links (K10=a), readiness findings, remind_po cooldown, archived rejection & atomic audit metadata', async () => {
    let createdByPoFeatureId = '';
    let createdSubtaskId = '';
    let disposableTaskId = '';
    let createdLinkId = '';
    let createdFindingId = '';
    const trackedActivityTaskIds = new Set<string>([featureTask.id, devBeSubtask.id, qaSubtask.id]);

    // 1. PO creates Feature + Subtask, moves Feature (propagating folderId to subtask), adds & updates link, creates & completes disposable task
    await withMcpClient(poToken, async (poClient) => {
      const feature = parseToolJson<Task>(
        (await poClient.callTool({
          name: 'create_task',
          arguments: {
            workspaceId: primaryWs.id,
            folderId: primaryFolder.id,
            title: 'P12 PO Created Feature',
            priority: 'high',
            startDate: '2026-12-01',
            dueDate: '2026-12-20',
          },
        })) as never,
      );
      createdByPoFeatureId = feature.id;
      trackedActivityTaskIds.add(feature.id);

      const subtask = parseToolJson<Task>(
        (await poClient.callTool({
          name: 'create_subtask',
          arguments: {
            workspaceId: primaryWs.id,
            parentTaskId: feature.id,
            deliveryArea: 'backend',
            effort: 'm',
            title: 'P12 BE Subtask',
            assigneeId: devBeUser.id,
            startDate: '2026-12-02',
            dueDate: '2026-12-10',
          },
        })) as never,
      );
      createdSubtaskId = subtask.id;
      trackedActivityTaskIds.add(subtask.id);

      const moved = parseToolJson<Task>(
        (await poClient.callTool({
          name: 'move_task',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: feature.id,
            targetFolderId: targetFolder.id,
          },
        })) as never,
      );
      assert.equal(moved.folderId, targetFolder.id);
      const movedSubtask = await TaskModel.findByPk(subtask.id);
      assert.equal(movedSubtask?.folderId, targetFolder.id);

      const addedLink = parseToolJson<TaskLink>(
        (await poClient.callTool({
          name: 'add_task_link',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: featureTask.id,
            title: 'OpenAPI Checkout Spec',
            url: 'https://docs.example.com/checkout-openapi',
            linkType: 'document',
          },
        })) as never,
      );
      createdLinkId = addedLink.id;

      const updatedLink = parseToolJson<TaskLink>(
        (await poClient.callTool({
          name: 'update_task_link',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: featureTask.id,
            linkId: addedLink.id,
            title: 'OpenAPI Checkout Spec v2',
            linkType: 'other',
          },
        })) as never,
      );
      assert.equal(updatedLink.title, 'OpenAPI Checkout Spec v2');

      const disposable = parseToolJson<Task>(
        (await poClient.callTool({
          name: 'create_task',
          arguments: {
            workspaceId: primaryWs.id,
            title: 'P12 Disposable Complete Check',
          },
        })) as never,
      );
      disposableTaskId = disposable.id;
      trackedActivityTaskIds.add(disposable.id);

      const completed = parseToolJson<Task>(
        (await poClient.callTool({
          name: 'complete_task',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: disposable.id,
            status: 'done',
            reviewNotes: 'Done by PO over MCP',
          },
        })) as never,
      );
      assert.equal(completed.status, 'done');

      // PO trying to edit Dev's comment -> FORBIDDEN
      const foreignCommentEdit = (await poClient.callTool({
        name: 'update_comment',
        arguments: {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
          commentId: seededComment.id,
          body: 'PO overwrite attempt',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(foreignCommentEdit.isError, true);
      assert.match(foreignCommentEdit.content[0]?.text ?? '', /^FORBIDDEN:/);

      // AUTH-016: PO is NOT member of secondaryWs -> FORBIDDEN
      const crossWsRelation = (await poClient.callTool({
        name: 'create_task_relation',
        arguments: {
          workspaceId: primaryWs.id,
          taskId: feature.id,
          targetTaskId: secondaryWsFeature.id,
          type: 'blocks',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(crossWsRelation.isError, true);
      assert.match(crossWsRelation.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // K10 = a direct service check: Dev cannot add or update Task Links even on a readable Feature
    await assert.rejects(
      () =>
        addTaskLinkMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
          title: 'Dev Unauthorized Link',
          url: 'https://example.com/dev',
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        updateTaskLinkMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
          linkId: createdLinkId,
          title: 'Dev Tamper',
        }),
      /FORBIDDEN:/,
    );

    // 2. Owner creates same-workspace relation and checks archived Workspace rejection
    await withMcpClient(ownerToken, async (ownerClient) => {
      const relation = parseToolJson<TaskRelation>(
        (await ownerClient.callTool({
          name: 'create_task_relation',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: featureTask.id,
            targetTaskId: relationTargetFeature.id,
            type: 'blocks',
          },
        })) as never,
      );
      assert.equal(relation.type, 'blocks');

      const archivedCreate = (await ownerClient.callTool({
        name: 'create_task',
        arguments: {
          workspaceId: archivedWs.id,
          title: 'Should Fail On Archived',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedCreate.isError, true);
      assert.match(archivedCreate.content[0]?.text ?? '', /^CONFLICT:/);
    });

    const longDescription = `### Scope\n${'- langkah verifikasi — hasil\n'.repeat(220)}`.trim();
    assert.ok(longDescription.length > 5_000);

    // 3. Dev moves own subtask to in_review via update_task, edits own comment, cannot remind_po
    await withMcpClient(devBeToken, async (devClient) => {
      const updated = parseToolJson<Task>(
        (await devClient.callTool({
          name: 'update_task',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: devBeSubtask.id,
            status: 'in_review',
            description: longDescription,
          },
        })) as never,
      );
      assert.equal(updated.status, 'in_review');
      assert.equal(updated.description, longDescription);
      assert.equal(
        (await TaskModel.findByPk(devBeSubtask.id))?.description,
        longDescription,
        'a description above the old 5.000 limit is persisted through MCP',
      );

      const editedComment = parseToolJson<TaskComment>(
        (await devClient.callTool({
          name: 'update_comment',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: featureTask.id,
            commentId: seededComment.id,
            body: 'Handoff to QA: API endpoint + idempotency unit tests verified.',
          },
        })) as never,
      );
      assert.equal(
        editedComment.body,
        'Handoff to QA: API endpoint + idempotency unit tests verified.',
      );
    });

    await assert.rejects(
      () => remindPoMcp(devBeUser.id, { workspaceId: primaryWs.id, featureTaskId: featureTask.id }),
      /FORBIDDEN:/,
    );

    // 4. QA without TaskCreationPermission is refused create_task; with permission creates Feature, atomically approves devBeSubtask + completes qaSubtask (complete_qa_review), opens readiness finding, and triggers remind_po + cooldown
    await withMcpClient(
      qaToken,
      async (qaClient) => {
        const qaForbidden = (await qaClient.callTool({
          name: 'create_task',
          arguments: {
            workspaceId: primaryWs.id,
            folderId: primaryFolder.id,
            title: 'P12 QA Denied Without Permission',
          },
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(qaForbidden.isError, true);
        assert.match(qaForbidden.content[0]?.text ?? '', /^FORBIDDEN:/);

        await TaskCreationPermissionModel.create({
          workspaceId: primaryWs.id,
          userId: qaUser.id,
          grantedBy: ownerUser.id,
        });

        const qaCreatedFeature = parseToolJson<Task>(
          (await qaClient.callTool({
            name: 'create_task',
            arguments: {
              workspaceId: primaryWs.id,
              folderId: primaryFolder.id,
              title: 'P12 QA Created Smoke Feature',
            },
          })) as never,
        );
        trackedActivityTaskIds.add(qaCreatedFeature.id);
        assert.equal(qaCreatedFeature.reporterId, qaUser.id);

        const reviewResult = parseToolJson<McpCompleteQaReviewResult>(
          (await qaClient.callTool({
            name: 'complete_qa_review',
            arguments: {
              workspaceId: primaryWs.id,
              taskId: qaSubtask.id,
              approveSubtaskIds: [devBeSubtask.id],
            },
          })) as never,
        );
        assert.equal(reviewResult.qaSubtask.status, 'done');
        assert.equal(reviewResult.approvedSubtasks[0]?.status, 'done');

        const finding = parseToolJson<RequirementFinding>(
          (await qaClient.callTool({
            name: 'create_readiness_finding',
            arguments: {
              workspaceId: primaryWs.id,
              featureTaskId: featureTask.id,
              requirementId: reqRow.id,
              category: 'data_or_edge_case_gap',
              severity: 'medium',
              summary: 'Specify TTL for idempotency keys',
              details: 'Requirement should clarify 24h retention window.',
              proposedCause: 'requirement_definition',
            },
          })) as never,
        );
        createdFindingId = finding.id;

        parseToolJson<RequirementFinding>(
          (await qaClient.callTool({
            name: 'triage_readiness_finding',
            arguments: {
              workspaceId: primaryWs.id,
              featureTaskId: featureTask.id,
              findingId: createdFindingId,
              classification: 'requirement_definition',
              rationale: 'QA agrees key TTL belongs in Requirement definition.',
            },
          })) as never,
        );

        const reminder = parseToolJson<RemindPoResponse>(
          (await qaClient.callTool({
            name: 'remind_po',
            arguments: {
              workspaceId: primaryWs.id,
              featureTaskId: featureTask.id,
            },
          })) as never,
        );
        assert.equal(reminder.success, true);
        assert.ok(reminder.remindedAt);

        const secondReminder = (await qaClient.callTool({
          name: 'remind_po',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
          },
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(secondReminder.isError, true);
        assert.match(secondReminder.content[0]?.text ?? '', /^TOO_MANY_REQUESTS:/);
      },
      'legacy',
    );

    // 5. Dev clarifies + submits matching triage position -> PO submits 3rd unanimous triage position & resolves finding
    await withMcpClient(devBeToken, async (devClient) => {
      const clarified = parseToolJson<RequirementFinding>(
        (await devClient.callTool({
          name: 'clarify_readiness_finding',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            findingId: createdFindingId,
            message: 'Redis key TTL currently configured to 86400s.',
          },
        })) as never,
      );
      assert.equal(clarified.clarifications.length, 1);

      parseToolJson<RequirementFinding>(
        (await devClient.callTool({
          name: 'triage_readiness_finding',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            findingId: createdFindingId,
            classification: 'requirement_definition',
            rationale: 'Backend confirms 24h should be documented in REQ.',
          },
        })) as never,
      );
    });

    await withMcpClient(poToken, async (poClient) => {
      const consensusFinding = parseToolJson<RequirementFinding>(
        (await poClient.callTool({
          name: 'triage_readiness_finding',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            findingId: createdFindingId,
            classification: 'requirement_definition',
            rationale: 'Product accepts adding 24h TTL to REQ.',
          },
        })) as never,
      );
      assert.equal(consensusFinding.currentDecision?.mode, 'consensus');

      const resolved = parseToolJson<RequirementFinding>(
        (await poClient.callTool({
          name: 'resolve_readiness_finding',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            findingId: createdFindingId,
            action: 'resolved',
            reason: '24h TTL documented across REQ acceptance criteria.',
          },
        })) as never,
      );
      assert.equal(resolved.status, 'resolved');
    });

    // 6. Verify atomic MCP audit metadata across every TaskActivity row emitted in P12 mutations
    assert.ok(createdByPoFeatureId && createdSubtaskId && disposableTaskId && archivedFeature.id);
    const activityRows = await TaskActivityModel.findAll({
      where: {
        workspaceId: primaryWs.id,
        taskId: { [Op.in]: [...trackedActivityTaskIds] },
      },
    });
    const byAction = new Map<string, TaskActivityModel[]>();
    for (const row of activityRows) {
      const list = byAction.get(row.action) ?? [];
      list.push(row);
      byAction.set(row.action, list);
    }
    const expectedMcpActions = [
      'task.created',
      'subtask.created',
      'task.moved',
      'subtask.moved',
      'task.link_added',
      'task.link_updated',
      'task.updated',
      'task.relation_added',
      'subtask.status_updated',
      'comment.edited',
      'feature.requirement_finding.recorded',
      'feature.requirement_finding.clarified',
      'feature.requirement_finding.triage_position_recorded',
      'feature.requirement_finding.resolved',
      'feature_po_reminded',
    ];
    for (const action of expectedMcpActions) {
      const rows = byAction.get(action) ?? [];
      assert.ok(rows.length >= 1, `expected at least one ${action} activity row`);
      for (const row of rows) {
        assert.deepEqual(
          {
            actorType: row.metadataJson?.actorType,
            via: row.metadataJson?.via,
            clientId: row.metadataJson?.clientId,
          },
          { actorType: 'agent', via: 'mcp', clientId },
          `expected MCP audit metadata on ${action}`,
        );
      }
    }
  });
});
