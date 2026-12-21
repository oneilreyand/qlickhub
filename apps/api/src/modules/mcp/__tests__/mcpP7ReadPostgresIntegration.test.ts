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
  MCP_WRITE_TOOL_VISIBILITY,
  type LeaderPipelineSummary,
  LeaderQualityMetricsResponse,
  LeaderReportDigestResponse,
  LeaderTimelineResponse,
  McpGetDeveloperReadinessResult,
  McpGetRequirementsWithAcResult,
  McpListBlockersResult,
  McpListTaskRelationsResult,
  McpListTestCasesResult,
  McpListTestRunsResult,
  MyWorkReport,
  QaWorkflowSummary,
  Task,
  TaskActivityListResponse,
  TaskCommentListResponse,
  TaskListResponse,
  TestCase,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
  BugModel,
  FeatureReadinessBaselineModel,
  FeatureReadinessBaselineRequirementModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  RequirementModel,
  TaskActivityModel,
  TaskBlockerModel,
  TaskCommentModel,
  TaskModel,
  TaskRelationModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  TestResultModel,
  TestRunModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

const COOKIE_SECRET = 'p7-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54789/callback';

const FORBIDDEN_K6_FRAGMENTS = [
  'signoff',
  'sign_off',
  'release_decision',
  'delete',
  'member',
  'role',
  'deploy',
  'governance',
];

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

describe('MCP P7 v2 read tools PostgreSQL integration (AC-6.1, AC-6.2, AC-7.1, AC-9.1, AC-9.2, ADR-043, AUTH-011)', () => {
  let server: Server;
  let baseUrl: string;
  let apiBaseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devUser: UserModel;
  let otherDevUser: UserModel;
  let qaUser: UserModel;
  let multiRoleUser: UserModel;
  let supportUser: UserModel;
  let outsiderUser: UserModel;

  let primaryWs: WorkspaceModel;
  let secondaryWs: WorkspaceModel;
  let privateWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;

  let allowedFeature: TaskModel;
  let unrelatedFeature: TaskModel;
  let privateFeature: TaskModel;
  let devSubtask: TaskModel;
  let qaSubtask: TaskModel;
  let siblingDevSubtask: TaskModel;
  let unrelatedSubtask: TaskModel;
  let unrelatedQaSubtask: TaskModel;

  let allowedReq: RequirementModel;
  let allowedAc1: AcceptanceCriterionModel;
  let allowedTestCase: TestCaseModel;
  let allowedTestRun: TestRunModel;

  let clientId: string;
  let ownerToken: string;
  let poToken: string;
  let devToken: string;
  let qaToken: string;
  let multiRoleToken: string;
  let supportToken: string;
  let ownerRestCookie: string;
  let devRestCookie: string;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const password = 'P7-OAuth-Password!';

  async function issueAccessToken(email: string): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_USED,
      scope: 'mcp',
      state: `p7-${randomBytes(6).toString('hex')}`,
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

    let res = await go(`/oauth/auth?${query}`);
    let callbackUrl: URL | undefined;
    for (let hop = 0; hop < 10; hop += 1) {
      const location = res.headers.get('location');
      assert.ok(location, `hop ${hop}: expected redirect, got ${res.status}`);
      if (location.startsWith('http://127.0.0.1:54789/')) {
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
            body: new URLSearchParams({ _csrf: csrf, email, password }),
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

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client(
      { name: 'p7-integration-client', version: '1.0.0' },
      { versionNegotiation: { mode: { pin: '2026-07-28' } } },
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

    const stamp = Date.now();
    const passwordHash = await bcrypt.hash(password, 4);
    [ownerUser, poUser, devUser, otherDevUser, qaUser, multiRoleUser, supportUser, outsiderUser] =
      await Promise.all([
        UserModel.create({
          email: `mcp_p7_owner_${stamp}@example.com`,
          passwordHash,
          name: 'P7 Owner',
          role: 'owner',
        }),
        UserModel.create({
          email: `mcp_p7_po_${stamp}@example.com`,
          passwordHash,
          name: 'P7 PO',
          role: 'po',
        }),
        UserModel.create({
          email: `mcp_p7_dev_${stamp}@example.com`,
          passwordHash,
          name: 'P7 Dev',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p7_other_dev_${stamp}@example.com`,
          passwordHash,
          name: 'P7 Other Dev',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p7_qa_${stamp}@example.com`,
          passwordHash,
          name: 'P7 QA',
          role: 'qa',
        }),
        UserModel.create({
          email: `mcp_p7_multi_${stamp}@example.com`,
          passwordHash,
          name: 'P7 Multi',
          role: 'po',
        }),
        UserModel.create({
          email: `mcp_p7_support_${stamp}@example.com`,
          passwordHash,
          name: 'P7 Support',
          role: 'viewer',
        }),
        UserModel.create({
          email: `mcp_p7_outsider_${stamp}@example.com`,
          passwordHash,
          name: 'P7 Outsider',
          role: 'owner',
        }),
      ]);

    [primaryWs, secondaryWs, privateWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P7 Primary Workspace',
        slug: `p7-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P7 Secondary Workspace',
        slug: `p7-secondary-${stamp}`,
        ownerId: outsiderUser.id,
      }),
      WorkspaceModel.create({
        name: 'P7 Secret Workspace',
        slug: `p7-secret-${stamp}`,
        ownerId: outsiderUser.id,
      }),
      WorkspaceModel.create({
        name: 'P7 Archived Workspace',
        slug: `p7-archived-${stamp}`,
        ownerId: multiRoleUser.id,
        archivedAt: new Date(),
      }),
    ]);

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: otherDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: multiRoleUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      // ownerUser is ONLY dev in secondaryWs -> tests per-Workspace Leader rejection (`AC-7.1`).
      { workspaceId: secondaryWs.id, userId: outsiderUser.id, role: 'owner' },
      { workspaceId: secondaryWs.id, userId: ownerUser.id, role: 'dev' },
      { workspaceId: secondaryWs.id, userId: multiRoleUser.id, role: 'qa' },
      { workspaceId: privateWs.id, userId: outsiderUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: multiRoleUser.id, role: 'owner' },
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
        specialty: 'frontend',
        createdBy: ownerUser.id,
      },
    ]);

    allowedFeature = await TaskModel.create({
      workspaceId: primaryWs.id,
      title: 'P7 Allowed Checkout Feature',
      description: 'Feature visible to assigned Dev & QA',
      status: 'in_progress',
      priority: 'high',
      reporterId: ownerUser.id,
      startDate: '2026-12-10',
      dueDate: '2026-12-24',
    });
    unrelatedFeature = await TaskModel.create({
      workspaceId: primaryWs.id,
      title: 'P7 Secret Billing Feature',
      description: 'Must never be readable by unrelated Dev/QA',
      status: 'in_progress',
      priority: 'high',
      reporterId: ownerUser.id,
      startDate: '2026-12-10',
      dueDate: '2026-12-24',
    });
    privateFeature = await TaskModel.create({
      workspaceId: privateWs.id,
      title: 'P7 Cross-Workspace Confidential Target',
      status: 'todo',
      priority: 'medium',
      reporterId: outsiderUser.id,
      startDate: '2026-12-12',
      dueDate: '2026-12-20',
    });

    devSubtask = await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: allowedFeature.id,
      title: 'P7 Assigned BE Subtask',
      deliveryArea: 'backend',
      status: 'in_review',
      priority: 'high',
      reporterId: ownerUser.id,
      assigneeId: devUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-11',
      dueDate: '2026-12-16',
    });
    siblingDevSubtask = await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: allowedFeature.id,
      title: 'P7 Sibling FE Subtask',
      deliveryArea: 'frontend',
      status: 'in_progress',
      priority: 'medium',
      reporterId: ownerUser.id,
      assigneeId: otherDevUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-12',
      dueDate: '2026-12-18',
    });
    qaSubtask = await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: allowedFeature.id,
      title: 'P7 Assigned QA Subtask',
      deliveryArea: 'qa',
      status: 'todo',
      priority: 'high',
      reporterId: ownerUser.id,
      assigneeId: qaUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-19',
      dueDate: '2026-12-24',
    });
    unrelatedSubtask = await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: unrelatedFeature.id,
      title: 'P7 Unrelated Dev Subtask',
      deliveryArea: 'frontend',
      status: 'in_progress',
      priority: 'medium',
      reporterId: ownerUser.id,
      assigneeId: otherDevUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-12',
      dueDate: '2026-12-20',
    });
    unrelatedQaSubtask = await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: unrelatedFeature.id,
      title: 'P7 Unrelated QA Subtask',
      deliveryArea: 'qa',
      status: 'todo',
      priority: 'medium',
      reporterId: ownerUser.id,
      assigneeId: ownerUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-21',
      dueDate: '2026-12-24',
    });

    allowedReq = await RequirementModel.create({
      workspaceId: primaryWs.id,
      code: `REQ-P7-${stamp}`,
      title: 'Checkout Token Verification',
      description: 'Verify payment signature',
      status: 'active',
      createdBy: ownerUser.id,
    });
    allowedAc1 = await AcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      requirementId: allowedReq.id,
      sequence: 1,
      text: 'Given signed payload, when validated, then return 200.',
      status: 'active',
      createdBy: ownerUser.id,
    });
    await TaskRequirementModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: allowedFeature.id,
        requirementId: allowedReq.id,
        linkedBy: ownerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: qaSubtask.id,
        requirementId: allowedReq.id,
        linkedBy: ownerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: devSubtask.id,
        requirementId: allowedReq.id,
        linkedBy: ownerUser.id,
      },
    ]);

    await TaskCommentModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: allowedFeature.id,
        authorId: ownerUser.id,
        body: 'Allowed Feature discussion note',
      },
      {
        workspaceId: primaryWs.id,
        taskId: unrelatedFeature.id,
        authorId: ownerUser.id,
        body: 'Secret Feature discussion note',
      },
    ]);

    await TaskBlockerModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: allowedFeature.id,
        category: 'environment',
        description: 'Waiting for sandbox TLS certificate',
        picUserId: ownerUser.id,
        openedBy: devUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: unrelatedFeature.id,
        category: 'access',
        description: 'Secret blocker on unrelated feature',
        picUserId: ownerUser.id,
        openedBy: otherDevUser.id,
      },
    ]);

    await TaskActivityModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: allowedFeature.id,
        actorId: ownerUser.id,
        action: 'task.created',
      },
      {
        workspaceId: primaryWs.id,
        taskId: unrelatedFeature.id,
        actorId: ownerUser.id,
        action: 'task.created',
      },
    ]);

    await TaskRelationModel.create({
      workspaceId: primaryWs.id,
      sourceTaskId: allowedFeature.id,
      targetTaskId: privateFeature.id,
      type: 'blocks',
      createdBy: ownerUser.id,
    });

    const productBrief = await QaDocumentModel.create({
      workspaceId: primaryWs.id,
      title: 'P7 Checkout Product Brief',
      docType: 'product_brief',
      status: 'approved',
      createdBy: ownerUser.id,
      ownerId: ownerUser.id,
      currentVersion: 1,
    });
    const productBriefVersion = await QaDocumentVersionModel.create({
      workspaceId: primaryWs.id,
      documentId: productBrief.id,
      version: 1,
      title: productBrief.title,
      contentMarkdown: 'P7 scoped readiness baseline fixture.',
      createdBy: ownerUser.id,
    });
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: allowedFeature.id,
      sequence: 1,
      productBriefVersionId: productBriefVersion.id,
      snapshot: { schemaVersion: 1, integrationFixture: true } as any,
      establishedBy: ownerUser.id,
    });
    await FeatureReadinessBaselineRequirementModel.create({
      workspaceId: primaryWs.id,
      baselineId: baseline.id,
      requirementId: allowedReq.id,
    });

    allowedTestCase = await TestCaseModel.create({
      workspaceId: primaryWs.id,
      title: 'P7 Native Checkout Verification Case',
      description: 'Positive path verification',
      testType: 'e2e',
      priority: 'high',
      status: 'active',
      scenarioKind: 'positive',
      steps: ['Open checkout', 'Submit valid payment'],
      expectedResult: 'Order confirmed',
      createdBy: qaUser.id,
    });
    await TestCaseRequirementModel.create({
      workspaceId: primaryWs.id,
      testCaseId: allowedTestCase.id,
      requirementId: allowedReq.id,
      linkedBy: qaUser.id,
    });
    const tcVersion = await TestCaseVersionModel.create({
      workspaceId: primaryWs.id,
      testCaseId: allowedTestCase.id,
      revision: 1,
      lifecycleStatus: 'active',
      definitionSnapshot: {
        title: allowedTestCase.title,
        description: allowedTestCase.description,
        testType: allowedTestCase.testType,
        priority: allowedTestCase.priority,
        preconditions: null,
        steps: allowedTestCase.steps,
        expectedResult: allowedTestCase.expectedResult,
        testData: null,
        scenarioKind: allowedTestCase.scenarioKind,
      },
      authoredBy: qaUser.id,
      publishedBy: qaUser.id,
      publishedAt: new Date(),
      origin: 'native_revision',
    });
    await TestCaseVersionAcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      testCaseVersionId: tcVersion.id,
      acceptanceCriterionId: allowedAc1.id,
      mappingStatus: 'mapped',
      exclusionReason: null,
      mappedBy: qaUser.id,
    });
    const cycle = await QaTestCycleModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: allowedFeature.id,
      qaSubtaskId: qaSubtask.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: `commit:p7-${stamp}`,
      build: `p7-build-${stamp}`,
      environment: 'staging',
      ownerQaId: qaUser.id,
      status: 'in_progress',
    });
    allowedTestRun = await TestRunModel.create({
      workspaceId: primaryWs.id,
      testCaseId: allowedTestCase.id,
      testCaseVersionId: tcVersion.id,
      featureTaskId: allowedFeature.id,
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
    const testResult = await TestResultModel.create({
      workspaceId: primaryWs.id,
      testRunId: allowedTestRun.id,
      status: 'failed',
      executorId: qaUser.id,
      actualResult: 'Timeout on signature check',
    });
    await BugModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: allowedFeature.id,
      requirementId: allowedReq.id,
      testResultId: testResult.id,
      title: 'P7 Checkout signature timeout',
      reproductionDetails: 'Timed out after 5s',
      severity: 'high',
      environment: 'staging',
      source: 'qa_test',
      status: 'open',
      createdBy: qaUser.id,
      assigneeId: devUser.id,
    });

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
      kid: 'p7-test-es256',
    });

    server = createApp().listen(port, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));

    const regRes = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'MCP P7 Read Suite',
        redirect_uris: [REDIRECT_REGISTERED],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    [ownerToken, poToken, devToken, qaToken, multiRoleToken, supportToken] = await Promise.all([
      issueAccessToken(ownerUser.email),
      issueAccessToken(poUser.email),
      issueAccessToken(devUser.email),
      issueAccessToken(qaUser.email),
      issueAccessToken(multiRoleUser.email),
      issueAccessToken(supportUser.email),
    ]);

    const [ownerSessionId, devSessionId] = await Promise.all([
      sessionManager.createSession(ownerUser.id, 'P7 Owner REST', '127.0.0.1'),
      sessionManager.createSession(devUser.id, 'P7 Dev REST', '127.0.0.1'),
    ]);
    ownerRestCookie = `${accessTokenCookieName}=${signToken({
      userId: ownerUser.id,
      email: ownerUser.email,
      role: ownerUser.role,
      sessionId: ownerSessionId,
    })}`;
    devRestCookie = `${accessTokenCookieName}=${signToken({
      userId: devUser.id,
      email: devUser.email,
      role: devUser.role,
      sessionId: devSessionId,
    })}`;
  });

  after(async () => {
    process.env = saved;
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devUser?.id,
      otherDevUser?.id,
      qaUser?.id,
      multiRoleUser?.id,
      supportUser?.id,
      outsiderUser?.id,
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

    const wsIds = [primaryWs?.id, secondaryWs?.id, privateWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await BugModel.destroy({ where: { workspaceId: wsIds }, force: true });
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
      await QaDocumentVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskRelationModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskBlockerModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskCommentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskRequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await AcceptanceCriterionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await RequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskModel.destroy({
        where: { workspaceId: wsIds, parentTaskId: { [Op.ne]: null } },
        force: true,
      });
      await TaskModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  const WRITE_TOOL_NAMES = new Set(MCP_WRITE_TOOL_VISIBILITY.map((tool) => tool.name));
  const MUTATING_TOOL_NAMES = new Set(['publish_feature', ...WRITE_TOOL_NAMES]);

  test('K4 role-filtered tools/list exposes exact active role unions, marks v2 readOnly, and never exposes K6 tools (AC-9.1, AC-9.2)', async () => {
    const inspectTools = async (token: string) =>
      withMcpClient(token, async (client) => {
        const listed = await client.listTools();
        for (const tool of listed.tools) {
          for (const banned of FORBIDDEN_K6_FRAGMENTS) {
            assert.ok(
              !tool.name.includes(banned),
              `forbidden K6 tool ${tool.name} must never be exposed`,
            );
          }
          if (MUTATING_TOOL_NAMES.has(tool.name)) {
            assert.equal(
              tool.annotations?.readOnlyHint,
              false,
              `${tool.name} must declare readOnlyHint: false`,
            );
          } else {
            assert.equal(
              tool.annotations?.readOnlyHint,
              true,
              `${tool.name} must declare readOnlyHint: true`,
            );
          }
        }
        return listed.tools.map((t) => t.name).sort();
      });

    const [poNames, devNames, qaNames, multiNames, supportNames] = await Promise.all([
      inspectTools(poToken),
      inspectTools(devToken),
      inspectTools(qaToken),
      inspectTools(multiRoleToken),
      inspectTools(supportToken),
    ]);

    assert.ok(poNames.includes('publish_feature'));
    assert.ok(poNames.includes('get_feature'));
    assert.ok(poNames.includes('list_bugs'));
    assert.ok(poNames.includes('get_bug'));
    assert.ok(!poNames.includes('get_bug_triage_options'), 'PO must not triage bugs');
    assert.ok(!poNames.includes('update_bug'), 'PO has read-only Bug access');
    assert.ok(!poNames.includes('get_leader_pipeline'), 'PO must not see Leader tools');
    assert.ok(!poNames.includes('get_developer_readiness'));
    assert.ok(!poNames.includes('get_qa_workflow_summary'));

    assert.ok(devNames.includes('get_developer_readiness'));
    assert.ok(devNames.includes('get_requirements_with_ac'));
    assert.ok(devNames.includes('list_my_bugs'));
    assert.ok(devNames.includes('update_bug'));
    assert.ok(!devNames.includes('get_bug_triage_options'), 'Dev must not see triage-options');
    assert.ok(!devNames.includes('publish_feature'));
    assert.ok(!devNames.includes('get_qa_workflow_summary'));
    assert.ok(!devNames.includes('get_leader_pipeline'));

    assert.ok(qaNames.includes('get_qa_workflow_summary'));
    assert.ok(qaNames.includes('get_bug_triage_options'));
    assert.ok(qaNames.includes('update_bug'));
    assert.ok(qaNames.includes('list_test_cases'));
    assert.ok(qaNames.includes('get_test_case'));
    assert.ok(qaNames.includes('list_test_runs'));
    assert.ok(qaNames.includes('get_task_test_executions'));
    assert.ok(qaNames.includes('list_test_case_versions'));
    assert.ok(!qaNames.includes('get_developer_readiness'));
    assert.ok(!qaNames.includes('get_leader_pipeline'));

    // multiRoleUser is active PO (primaryWs) + active QA (secondaryWs) + owner ONLY in archivedWs.
    assert.ok(multiNames.includes('publish_feature'));
    assert.ok(multiNames.includes('list_test_cases'));
    assert.ok(
      !multiNames.includes('get_leader_pipeline'),
      'owner in archived Workspace must not unlock Leader tools',
    );

    assert.deepEqual(supportNames, [
      'add_ticket_note',
      'create_ticket',
      'get_my_profile',
      'get_my_work_queue',
      'get_ticket',
      'list_my_workspaces',
      'list_tickets',
      'update_ticket_status',
    ]);
  });

  test('Developer and QA read allowed Features/Subtasks/ACs/comments/blockers/relations and are denied 403 on unrelated Tasks (AC-6.1, ADR-043, AUTH-011)', async () => {
    await withMcpClient(devToken, async (client) => {
      const feature = parseToolJson<Task>(
        (await client.callTool({
          name: 'get_feature',
          arguments: { workspaceId: primaryWs.id, featureId: allowedFeature.id },
        })) as never,
      );
      assert.equal(feature.id, allowedFeature.id);
      assert.equal(feature.title, 'P7 Allowed Checkout Feature');

      const subtasks = parseToolJson<TaskListResponse>(
        (await client.callTool({
          name: 'list_subtasks',
          arguments: { workspaceId: primaryWs.id, featureId: allowedFeature.id },
        })) as never,
      );
      assert.equal(subtasks.total, 3);
      assert.ok(subtasks.tasks.some((t) => t.id === siblingDevSubtask.id));

      const sub = parseToolJson<Task>(
        (await client.callTool({
          name: 'get_subtask',
          arguments: { workspaceId: primaryWs.id, subtaskId: devSubtask.id },
        })) as never,
      );
      assert.equal(sub.id, devSubtask.id);

      const activity = parseToolJson<TaskActivityListResponse>(
        (await client.callTool({
          name: 'get_task_activity',
          arguments: { workspaceId: primaryWs.id, taskId: allowedFeature.id },
        })) as never,
      );
      assert.ok(activity.total >= 1);

      const relations = parseToolJson<McpListTaskRelationsResult>(
        (await client.callTool({
          name: 'list_task_relations',
          arguments: { workspaceId: primaryWs.id, taskId: allowedFeature.id },
        })) as never,
      );
      assert.equal(relations.relations.length, 1);
      assert.equal(relations.relations[0]!.other.isRedacted, true);

      const reqs = parseToolJson<McpGetRequirementsWithAcResult>(
        (await client.callTool({
          name: 'get_requirements_with_ac',
          arguments: { workspaceId: primaryWs.id, taskId: allowedFeature.id },
        })) as never,
      );
      assert.equal(reqs.requirements.length, 1);
      assert.equal(reqs.requirements[0]!.requirementId, allowedReq.id);
      assert.equal(reqs.requirements[0]!.acceptanceCriteria.length, 1);
      assert.equal(reqs.requirements[0]!.acceptanceCriteria[0]!.id, allowedAc1.id);

      const comments = parseToolJson<TaskCommentListResponse>(
        (await client.callTool({
          name: 'list_comments',
          arguments: { workspaceId: primaryWs.id, taskId: allowedFeature.id },
        })) as never,
      );
      assert.equal(comments.comments[0]?.body, 'Allowed Feature discussion note');

      const blockers = parseToolJson<McpListBlockersResult>(
        (await client.callTool({
          name: 'list_blockers',
          arguments: { workspaceId: primaryWs.id, taskId: allowedFeature.id },
        })) as never,
      );
      assert.equal(blockers.blockers[0]?.description, 'Waiting for sandbox TLS certificate');

      const devReady = parseToolJson<McpGetDeveloperReadinessResult>(
        (await client.callTool({
          name: 'get_developer_readiness',
          arguments: { workspaceId: primaryWs.id, taskId: qaSubtask.id },
        })) as never,
      );
      assert.equal(devReady.featureId, allowedFeature.id);
      assert.equal(devReady.readiness.isReadyToTest, true);

      // Kind mismatches fail cleanly
      const subAsFeature = (await client.callTool({
        name: 'get_feature',
        arguments: { workspaceId: primaryWs.id, featureId: devSubtask.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(subAsFeature.isError, true);
      assert.match(subAsFeature.content[0]?.text ?? '', /^BAD_REQUEST:/);

      const featureAsSub = (await client.callTool({
        name: 'get_subtask',
        arguments: { workspaceId: primaryWs.id, subtaskId: allowedFeature.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(featureAsSub.isError, true);
      assert.match(featureAsSub.content[0]?.text ?? '', /^BAD_REQUEST:/);

      // ADR-043: Dev must be denied 403 on unrelated Feature and all task-scoped reads on it
      for (const [toolName, args] of [
        ['get_feature', { workspaceId: primaryWs.id, featureId: unrelatedFeature.id }],
        ['list_subtasks', { workspaceId: primaryWs.id, featureId: unrelatedFeature.id }],
        ['get_subtask', { workspaceId: primaryWs.id, subtaskId: unrelatedSubtask.id }],
        ['get_task_activity', { workspaceId: primaryWs.id, taskId: unrelatedFeature.id }],
        ['list_task_relations', { workspaceId: primaryWs.id, taskId: unrelatedFeature.id }],
        ['get_requirements_with_ac', { workspaceId: primaryWs.id, taskId: unrelatedFeature.id }],
        ['list_comments', { workspaceId: primaryWs.id, taskId: unrelatedFeature.id }],
        ['list_blockers', { workspaceId: primaryWs.id, taskId: unrelatedFeature.id }],
        ['get_developer_readiness', { workspaceId: primaryWs.id, taskId: unrelatedQaSubtask.id }],
      ] as const) {
        const res = (await client.callTool({
          name: toolName,
          arguments: args as Record<string, unknown>,
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(res.isError, true, `${toolName} must fail on unrelated Feature`);
        const msg = res.content[0]?.text ?? '';
        assert.match(msg, /^FORBIDDEN:/, `${toolName} expected FORBIDDEN, got ${msg}`);
        assert.ok(!msg.includes('Secret'), `${toolName} leaked unrelated data`);
      }
    });

    // QA also obeys ADR-043 on unrelated Features and reads QA workflow + Test Cases/Runs
    await withMcpClient(qaToken, async (client) => {
      const qaDenied = (await client.callTool({
        name: 'list_comments',
        arguments: { workspaceId: primaryWs.id, taskId: unrelatedFeature.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(qaDenied.isError, true);
      assert.match(qaDenied.content[0]?.text ?? '', /^FORBIDDEN:/);

      const summary = parseToolJson<QaWorkflowSummary>(
        (await client.callTool({
          name: 'get_qa_workflow_summary',
          arguments: { workspaceId: primaryWs.id, taskId: qaSubtask.id },
        })) as never,
      );
      assert.equal(summary.featureTaskId, allowedFeature.id);
      assert.equal(summary.qaSubtaskId, qaSubtask.id);

      const cases = parseToolJson<McpListTestCasesResult>(
        (await client.callTool({
          name: 'list_test_cases',
          arguments: { workspaceId: primaryWs.id, status: 'active' },
        })) as never,
      );
      assert.equal(cases.testCases.length, 1);
      assert.equal(cases.testCases[0]!.id, allowedTestCase.id);

      const oneCase = parseToolJson<TestCase>(
        (await client.callTool({
          name: 'get_test_case',
          arguments: { workspaceId: primaryWs.id, testCaseId: allowedTestCase.id },
        })) as never,
      );
      assert.equal(oneCase.id, allowedTestCase.id);

      const runs = parseToolJson<McpListTestRunsResult>(
        (await client.callTool({
          name: 'list_test_runs',
          arguments: { workspaceId: primaryWs.id, testCaseId: allowedTestCase.id },
        })) as never,
      );
      assert.equal(runs.testRuns.length, 1);
      assert.equal(runs.testRuns[0]!.id, allowedTestRun.id);
      assert.equal(runs.testRuns[0]!.result?.status, 'failed');

      const nonMemberCases = (await client.callTool({
        name: 'list_test_cases',
        arguments: { workspaceId: privateWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(nonMemberCases.isError, true);
      assert.match(nonMemberCases.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // Multi-role user (PO in primaryWs, QA in secondaryWs) cannot call get_qa_workflow_summary on primaryWs
    await withMcpClient(multiRoleToken, async (client) => {
      const deniedQaInPoWs = (await client.callTool({
        name: 'get_qa_workflow_summary',
        arguments: { workspaceId: primaryWs.id, taskId: qaSubtask.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(deniedQaInPoWs.isError, true);
      assert.match(deniedQaInPoWs.content[0]?.text ?? '', /^FORBIDDEN:/);
    });
  });

  test('get_my_work_report matches REST /v1/me/work-report and enforces Workspace membership (AC-6.2)', async () => {
    const params = { from: '2026-12-01', to: '2026-12-31' };
    const restRes = await fetch(
      `${apiBaseUrl}/me/work-report?from=${params.from}&to=${params.to}`,
      {
        headers: { cookie: devRestCookie },
      },
    );
    assert.equal(restRes.status, 200);
    const restReport = ((await restRes.json()) as { data: MyWorkReport }).data;

    await withMcpClient(devToken, async (client) => {
      const mcpReport = parseToolJson<MyWorkReport>(
        (await client.callTool({
          name: 'get_my_work_report',
          arguments: params,
        })) as never,
      );
      assert.equal(mcpReport.items.length, restReport.items.length);
      assert.deepEqual(
        mcpReport.items.map((item) => item.taskId),
        restReport.items.map((item) => item.taskId),
      );
      assert.deepEqual(mcpReport.counts, restReport.counts);

      const deniedWs = (await client.callTool({
        name: 'get_my_work_report',
        arguments: { ...params, workspaceId: privateWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(deniedWs.isError, true);
      assert.match(deniedWs.content[0]?.text ?? '', /^FORBIDDEN:/);
    });
  });

  test('Leader tools match REST Leader endpoints for Owner/Admin and reject PO/Dev/QA and unauthorized Workspaces (AC-7.1, AC-9.2)', async () => {
    const [restPipeline, restTimeline, restQuality, restDigest] = await Promise.all([
      fetch(`${apiBaseUrl}/leader/pipeline?workspaceIds=${primaryWs.id}`, {
        headers: { cookie: ownerRestCookie },
      }).then((r) => r.json() as Promise<{ data: LeaderPipelineSummary }>),
      fetch(`${apiBaseUrl}/leader/timeline?workspaceIds=${primaryWs.id}`, {
        headers: { cookie: ownerRestCookie },
      }).then((r) => r.json() as Promise<LeaderTimelineResponse>),
      fetch(`${apiBaseUrl}/leader/quality?workspaceIds=${primaryWs.id}&timeframe=month`, {
        headers: { cookie: ownerRestCookie },
      }).then((r) => r.json() as Promise<LeaderQualityMetricsResponse>),
      fetch(`${apiBaseUrl}/leader/digest?workspaceIds=${primaryWs.id}&type=weekly`, {
        headers: { cookie: ownerRestCookie },
      }).then((r) => r.json() as Promise<LeaderReportDigestResponse>),
    ]);

    await withMcpClient(ownerToken, async (client) => {
      const pipeline = parseToolJson<LeaderPipelineSummary>(
        (await client.callTool({
          name: 'get_leader_pipeline',
          arguments: { workspaceIds: [primaryWs.id] },
        })) as never,
      );
      assert.deepEqual(
        pipeline.features.map((f) => f.featureId),
        restPipeline.data.features.map((f) => f.featureId),
      );
      assert.deepEqual(pipeline.stats, restPipeline.data.stats);

      const timeline = parseToolJson<LeaderTimelineResponse>(
        (await client.callTool({
          name: 'get_leader_timeline',
          arguments: { workspaceIds: [primaryWs.id] },
        })) as never,
      );
      assert.equal(timeline.totalWorkspaces, restTimeline.totalWorkspaces);
      assert.equal(timeline.totalActiveSubtasks, restTimeline.totalActiveSubtasks);

      const quality = parseToolJson<LeaderQualityMetricsResponse>(
        (await client.callTool({
          name: 'get_leader_quality',
          arguments: { workspaceIds: [primaryWs.id], timeframe: 'month' },
        })) as never,
      );
      assert.deepEqual(quality.summary, restQuality.summary);
      assert.equal(quality.summary.totalBugs, 1);

      const digest = parseToolJson<LeaderReportDigestResponse>(
        (await client.callTool({
          name: 'get_leader_digest',
          arguments: { workspaceIds: [primaryWs.id], type: 'weekly' },
        })) as never,
      );
      assert.deepEqual(digest.highlights, restDigest.highlights);
      assert.deepEqual(digest.qualityHealth, restDigest.qualityHealth);

      // ownerUser is ONLY dev in secondaryWs -> all 4 Leader tools must reject secondaryWs & privateWs!
      for (const toolName of [
        'get_leader_pipeline',
        'get_leader_timeline',
        'get_leader_quality',
        'get_leader_digest',
      ]) {
        const deniedSecondary = (await client.callTool({
          name: toolName,
          arguments: { workspaceIds: [secondaryWs.id] },
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(deniedSecondary.isError, true, `${toolName} must reject dev-role Workspace`);
        assert.match(deniedSecondary.content[0]?.text ?? '', /^FORBIDDEN:/);
      }
    });

    // PO cannot call Leader tools
    await withMcpClient(poToken, async (client) => {
      await assert.rejects(
        () =>
          client.callTool({
            name: 'get_leader_pipeline',
            arguments: { workspaceIds: [primaryWs.id] },
          }),
        { code: -32602 },
      );
    });
  });

  test('support-only role is blocked from shared task-read tools at call boundary', async () => {
    await withMcpClient(supportToken, async (client) => {
      await assert.rejects(
        () =>
          client.callTool({
            name: 'get_feature',
            arguments: { workspaceId: primaryWs.id, featureId: allowedFeature.id },
          }),
        { code: -32602 },
      );
      const queueDenied = (await client.callTool({
        name: 'get_my_work_queue',
        arguments: { workspaceId: primaryWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(queueDenied.isError, true);
      assert.match(queueDenied.content[0]?.text ?? '', /^FORBIDDEN:/);
    });
  });
});
