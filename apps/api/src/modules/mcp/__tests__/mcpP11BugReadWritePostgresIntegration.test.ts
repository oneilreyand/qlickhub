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
  MCP_P11_TOOL_VISIBILITY,
  type BugActivity,
  type BugResolutionEvent,
  type BugRetestHistory,
  type BugRetestRun,
  type BugTriageOptions,
  type BugWithContext,
  type McpListBugActivityResult,
  type McpListBugsResult,
  type MyBugsResponse,
  type QaTestCycle,
  type TestRun,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
  BugActivityModel,
  BugEvidenceLinkModel,
  BugModel,
  BugResolutionEventModel,
  BugRetestAttemptModel,
  FeatureReadinessBaselineModel,
  FeatureReadinessBaselineRequirementModel,
  NotificationOutboxModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  RequirementModel,
  SupportTicketModel,
  TaskActivityModel,
  TaskRequirementModel,
  TaskModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  TestResultEvidenceManifestModel,
  TestResultEvidenceModel,
  TestResultModel,
  TestRunModel,
  TicketBugLinkModel,
  TicketEventModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

const COOKIE_SECRET = 'p11-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54811/callback';

const P11_READ_TOOLS = [
  'list_my_bugs',
  'list_bugs',
  'get_bug',
  'get_bug_triage_options',
  'get_bug_retest_history',
  'list_bug_activity',
] as const;

const P11_SHARED_READ_TOOLS = [
  'list_my_bugs',
  'list_bugs',
  'get_bug',
  'get_bug_retest_history',
  'list_bug_activity',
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

describe('MCP P11 Bug Read & Edit Pack PostgreSQL integration (REQ-11, AUTH-013, QA-011, USER-TICKETS, AI-021)', () => {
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
  let outsiderUser: UserModel;

  let ownerToken: string;
  let poToken: string;
  let devBeToken: string;
  let otherDevToken: string;
  let qaToken: string;
  let supportToken: string;
  let outsiderToken: string;

  let primaryWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;

  let featureTask: TaskModel;
  let teamFeatureTask: TaskModel;
  let devBeSubtask: TaskModel;
  let qaSubtask: TaskModel;
  let teamOtherDevSubtask: TaskModel;
  let reqRow: RequirementModel;
  let acRow: AcceptanceCriterionModel;
  let teamReqRow: RequirementModel;
  let archivedFeature: TaskModel;
  let archivedReq: RequirementModel;

  let testCaseRow: TestCaseModel;
  let testCaseVersionRow: TestCaseVersionModel;
  let qaBug: BugModel;
  let triageBug: BugModel;
  let teamBug: BugModel;
  let archivedBug: BugModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P11-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p11-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:54811/')) {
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
    const sid = await sessionManager.createSession(user.id, 'P11 Parity', '127.0.0.1');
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
      { name: 'p11-integration-client', version: '1.0.0' },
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
      kid: 'p11-test-es256',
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
    [ownerUser, poUser, devBeUser, otherDevUser, qaUser, supportUser, outsiderUser] =
      await Promise.all([
        UserModel.create({
          email: `mcp_p11_owner_${stamp}@example.com`,
          passwordHash,
          name: 'P11 Owner',
          role: 'owner',
        }),
        UserModel.create({
          email: `mcp_p11_po_${stamp}@example.com`,
          passwordHash,
          name: 'P11 PO',
          role: 'po',
        }),
        UserModel.create({
          email: `mcp_p11_dev_be_${stamp}@example.com`,
          passwordHash,
          name: 'P11 Dev BE',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p11_dev_other_${stamp}@example.com`,
          passwordHash,
          name: 'P11 Other Dev',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p11_qa_${stamp}@example.com`,
          passwordHash,
          name: 'P11 QA',
          role: 'qa',
        }),
        UserModel.create({
          email: `mcp_p11_support_${stamp}@example.com`,
          passwordHash,
          name: 'P11 Support',
          role: 'viewer',
        }),
        UserModel.create({
          email: `mcp_p11_outsider_${stamp}@example.com`,
          passwordHash,
          name: 'P11 Outsider',
          role: 'qa',
        }),
      ]);

    [primaryWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P11 Primary Workspace',
        slug: `p11-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P11 Archived Workspace',
        slug: `p11-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    primaryFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'P11 Bug Pack Folder',
      createdBy: ownerUser.id,
    });

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: otherDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: archivedWs.id, userId: devBeUser.id, role: 'dev' },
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

    [featureTask, teamFeatureTask, archivedFeature] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P11 Settlement Core Feature',
        status: 'todo',
        priority: 'high',
        reporterId: poUser.id,
        startDate: '2026-12-01',
        dueDate: '2026-12-30',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P11 Team Visible Feature',
        status: 'todo',
        priority: 'medium',
        reporterId: poUser.id,
      }),
      TaskModel.create({
        workspaceId: archivedWs.id,
        title: 'P11 Archived Feature',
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
        title: 'BE Settlement Handler',
        deliveryArea: 'backend',
        effort: 'm',
        status: 'in_progress',
        priority: 'high',
        assignmentMode: 'assigned',
        assigneeId: devBeUser.id,
        reporterId: poUser.id,
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: featureTask.id,
        title: 'QA Settlement Verification',
        deliveryArea: 'qa',
        effort: 's',
        status: 'todo',
        priority: 'medium',
        assignmentMode: 'assigned',
        assigneeId: qaUser.id,
        reporterId: poUser.id,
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

    [reqRow, teamReqRow, archivedReq] = await Promise.all([
      RequirementModel.create({
        workspaceId: primaryWs.id,
        code: `REQ-P11-${stamp}`,
        title: 'Idempotent webhook delivery',
        description: 'Duplicate delivery must return HTTP 409.',
        status: 'active',
        createdBy: poUser.id,
      }),
      RequirementModel.create({
        workspaceId: primaryWs.id,
        code: `REQ-P11-TEAM-${stamp}`,
        title: 'Team feature webhook signature',
        description: 'HMAC verification must remain strict.',
        status: 'active',
        createdBy: poUser.id,
      }),
      RequirementModel.create({
        workspaceId: archivedWs.id,
        code: `REQ-P11-ARCH-${stamp}`,
        title: 'Archived Req',
        description: 'Archived workspace requirement.',
        status: 'active',
        createdBy: ownerUser.id,
      }),
    ]);

    acRow = await AcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      requirementId: reqRow.id,
      sequence: 1,
      text: 'Duplicate idempotency key returns HTTP 409.',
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
      {
        workspaceId: primaryWs.id,
        taskId: teamFeatureTask.id,
        requirementId: teamReqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: teamOtherDevSubtask.id,
        requirementId: teamReqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: archivedWs.id,
        taskId: archivedFeature.id,
        requirementId: archivedReq.id,
        linkedBy: ownerUser.id,
      },
    ]);

    const brief = await QaDocumentModel.create({
      workspaceId: primaryWs.id,
      title: 'P11 Settlement Brief',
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
      contentMarkdown: 'P11 Brief fixture.',
      createdBy: poUser.id,
    });
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: featureTask.id,
      sequence: 1,
      productBriefVersionId: briefVersion.id,
      snapshot: { schemaVersion: 1, integrationFixture: true } as never,
      establishedBy: ownerUser.id,
    });
    await FeatureReadinessBaselineRequirementModel.create({
      workspaceId: primaryWs.id,
      baselineId: baseline.id,
      requirementId: reqRow.id,
    });

    testCaseRow = await TestCaseModel.create({
      workspaceId: primaryWs.id,
      title: 'Reject duplicate webhook key',
      description: 'Verify duplicate idempotency key returns 409.',
      testType: 'integration',
      priority: 'high',
      status: 'active',
      scenarioKind: 'positive',
      steps: ['POST same idempotency key twice'],
      expectedResult: 'HTTP 409 returned on replay',
      createdBy: qaUser.id,
    });
    await TestCaseRequirementModel.create({
      workspaceId: primaryWs.id,
      testCaseId: testCaseRow.id,
      requirementId: reqRow.id,
      linkedBy: qaUser.id,
    });
    testCaseVersionRow = await TestCaseVersionModel.create({
      workspaceId: primaryWs.id,
      testCaseId: testCaseRow.id,
      revision: 1,
      lifecycleStatus: 'active',
      definitionSnapshot: {
        title: testCaseRow.title,
        description: testCaseRow.description,
        testType: testCaseRow.testType,
        priority: testCaseRow.priority,
        preconditions: null,
        steps: testCaseRow.steps,
        expectedResult: testCaseRow.expectedResult,
        testData: null,
        scenarioKind: testCaseRow.scenarioKind,
        requirementIds: [reqRow.id],
      },
      authoredBy: qaUser.id,
      publishedBy: qaUser.id,
      publishedAt: new Date(),
      origin: 'native_revision',
    });
    await TestCaseVersionAcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      testCaseVersionId: testCaseVersionRow.id,
      acceptanceCriterionId: acRow.id,
      mappingStatus: 'mapped',
      exclusionReason: null,
      mappedBy: qaUser.id,
    });

    const initialCycle = await QaTestCycleModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: featureTask.id,
      qaSubtaskId: qaSubtask.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: `commit:p11-initial-${stamp}`,
      build: `1.0.0-${stamp}`,
      environment: 'staging',
      ownerQaId: qaUser.id,
      status: 'in_progress',
    });
    const failedRun = await TestRunModel.create({
      workspaceId: primaryWs.id,
      testCaseId: testCaseRow.id,
      testCaseVersionId: testCaseVersionRow.id,
      featureTaskId: featureTask.id,
      qaSubtaskId: qaSubtask.id,
      testCycleId: initialCycle.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: initialCycle.candidateFingerprint,
      build: initialCycle.build,
      environment: initialCycle.environment,
      status: 'completed',
      executorId: qaUser.id,
      completedAt: new Date(),
    });
    const failedResult = await TestResultModel.create({
      workspaceId: primaryWs.id,
      testRunId: failedRun.id,
      status: 'failed',
      executorId: qaUser.id,
      actualResult: 'Replay returned HTTP 200.',
    });

    [qaBug, triageBug, teamBug, archivedBug] = await Promise.all([
      BugModel.create({
        workspaceId: primaryWs.id,
        featureTaskId: featureTask.id,
        requirementId: reqRow.id,
        testResultId: failedResult.id,
        assigneeId: devBeUser.id,
        source: 'qa_test',
        scope: 'in_scope',
        environment: 'staging',
        title: 'P11 Replay settlement returns 200',
        severity: 'high',
        status: 'open',
        reproductionDetails: 'Send duplicate key to /v1/settlements.',
        createdBy: qaUser.id,
      }),
      BugModel.create({
        workspaceId: primaryWs.id,
        featureTaskId: featureTask.id,
        requirementId: null,
        assigneeId: null,
        source: 'dev_finding',
        scope: null,
        environment: 'development',
        title: 'P11 Triage Pending Finding',
        severity: 'medium',
        status: 'needs_triage',
        reproductionDetails: 'Observed unhandled timeout branch during local test.',
        createdBy: devBeUser.id,
      }),
      BugModel.create({
        workspaceId: primaryWs.id,
        featureTaskId: teamFeatureTask.id,
        requirementId: teamReqRow.id,
        assigneeId: devBeUser.id,
        source: 'qa_test',
        scope: 'in_scope',
        environment: 'staging',
        title: 'P11 Team Visible Signature Bug',
        severity: 'medium',
        status: 'open',
        reproductionDetails: 'Signature header mismatch is logged as 200.',
        createdBy: qaUser.id,
      }),
      BugModel.create({
        workspaceId: archivedWs.id,
        featureTaskId: archivedFeature.id,
        requirementId: archivedReq.id,
        assigneeId: devBeUser.id,
        source: 'qa_test',
        scope: 'in_scope',
        environment: 'staging',
        title: 'P11 Archived Bug',
        severity: 'low',
        status: 'open',
        reproductionDetails: 'Archived bug details.',
        createdBy: qaUser.id,
      }),
    ]);

    await BugActivityModel.create({
      workspaceId: primaryWs.id,
      bugId: qaBug.id,
      actorId: qaUser.id,
      action: 'bug_created',
      metadata: { source: 'qa_test' },
    });

    const linkedTicket = await SupportTicketModel.create({
      workspaceId: primaryWs.id,
      number: 901,
      title: 'Customer charged twice on retry',
      description: 'Safe summary description without reporter PII.',
      severity: 'high',
      channel: 'whatsapp',
      receivedAt: new Date(),
      reporterName: 'Budi Santoso Confidential',
      customerRef: 'CUST-SECRET-999',
      status: 'in_progress',
      createdBy: supportUser.id,
    });
    await TicketBugLinkModel.create({
      workspaceId: primaryWs.id,
      ticketId: linkedTicket.id,
      bugId: qaBug.id,
      linkedBy: qaUser.id,
    });

    const regRes = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P11 MCP Client',
        redirect_uris: [REDIRECT_REGISTERED],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: 'mcp',
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    [
      ownerToken,
      poToken,
      devBeToken,
      otherDevToken,
      qaToken,
      supportToken,
      outsiderToken,
    ] = await Promise.all([
      mintToken(ownerUser),
      mintToken(poUser),
      mintToken(devBeUser),
      mintToken(otherDevUser),
      mintToken(qaUser),
      mintToken(supportUser),
      mintToken(outsiderUser),
    ]);
  });

  after(async () => {
    process.env = saved;
    Object.assign(env, savedEnvConfig);
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devBeUser?.id,
      otherDevUser?.id,
      qaUser?.id,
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

    const wsIds = [primaryWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugRetestAttemptModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugEvidenceLinkModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestRunModel.update(
        { retestBugId: null, retestResolutionEventId: null },
        { where: { workspaceId: wsIds } },
      );
      await BugResolutionEventModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TicketBugLinkModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TicketEventModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await SupportTicketModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestResultEvidenceModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestResultEvidenceManifestModel.destroy({ where: { workspaceId: wsIds }, force: true });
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
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  test('K4 role-filtered tools/list, annotations, and AI-021 field bans for P11 Bug tools', async () => {
    const inspectTools = (token: string) =>
      withMcpClient(token, async (client) => {
        const listed = await client.listTools();
        return new Map(listed.tools.map((tool) => [tool.name, tool]));
      });

    const [ownerMap, poMap, devMap, qaMap, supportMap, outsiderMap] = await Promise.all([
      inspectTools(ownerToken),
      inspectTools(poToken),
      inspectTools(devBeToken),
      inspectTools(qaToken),
      inspectTools(supportToken),
      inspectTools(outsiderToken),
    ]);

    for (const toolName of [...P11_READ_TOOLS, ...MCP_P11_TOOL_VISIBILITY.map((t) => t.name)]) {
      assert.ok(ownerMap.has(toolName), `Owner must see ${toolName}`);
      assert.ok(qaMap.has(toolName), `QA must see ${toolName}`);
      assert.ok(!supportMap.has(toolName), `support must not see ${toolName}`);
    }
    assert.ok(!outsiderMap.has('get_bug_triage_options'));
    assert.ok(!outsiderMap.has('update_bug'));

    for (const sharedRead of P11_SHARED_READ_TOOLS) {
      assert.ok(poMap.has(sharedRead), `PO must see ${sharedRead}`);
      assert.ok(devMap.has(sharedRead), `Dev must see ${sharedRead}`);
    }
    assert.ok(!poMap.has('get_bug_triage_options'));
    assert.ok(!poMap.has('update_bug'));
    assert.ok(!devMap.has('get_bug_triage_options'));
    assert.ok(devMap.has('update_bug'));

    assert.equal(ownerMap.size, 116);
    assert.equal(poMap.size, 89);
    assert.equal(devMap.size, 65);
    assert.equal(qaMap.size, 100);
    assert.equal(supportMap.size, 8);

    for (const readName of P11_READ_TOOLS) {
      assert.equal(qaMap.get(readName)?.annotations?.readOnlyHint, true, `${readName} readOnlyHint`);
    }
    const updateTool = qaMap.get('update_bug');
    assert.ok(updateTool);
    assert.equal(updateTool.annotations?.readOnlyHint, false);
    assert.equal(updateTool.annotations?.destructiveHint, false);
    assert.equal(updateTool.annotations?.idempotentHint, false);

    const propKeys = Object.keys(
      (updateTool.inputSchema as { properties?: Record<string, unknown> })?.properties ?? {},
    );
    assert.ok(!propKeys.includes('environment'));
    for (const forbidden of MCP_AGENT_FORBIDDEN_INPUT_FIELDS) {
      assert.ok(!propKeys.includes(forbidden), `update_bug must not accept ${forbidden}`);
    }
  });

  test('P11 read tools enforce AUTH-013, USER-TICKETS PII stripping, queues & REST parity', async () => {
    const [qaRestHub, devRestBugs, restDetail] = await Promise.all([
      apiGet<MyBugsResponse>(qaUser, `/me/bugs?workspaceId=${primaryWs.id}`),
      apiGet<{ bugs: BugWithContext[] }>(devBeUser, `/workspaces/${primaryWs.id}/bugs`),
      apiGet<{ bug: BugWithContext }>(devBeUser, `/workspaces/${primaryWs.id}/bugs/${qaBug.id}`),
    ]);

    await withMcpClient(qaToken, async (qaClient) => {
      const mcpHub = parseToolJson<MyBugsResponse>(
        (await qaClient.callTool({
          name: 'list_my_bugs',
          arguments: { workspaceId: primaryWs.id },
        })) as never,
      );
      assert.deepEqual(mcpHub.counts, qaRestHub.counts);
      assert.ok(mcpHub.counts.needsTriage >= 1);
      assert.deepEqual(
        mcpHub.bugs.map((b) => b.id).sort(),
        qaRestHub.bugs.map((b) => b.id).sort(),
      );

      const triageOptions = parseToolJson<BugTriageOptions>(
        (await qaClient.callTool({
          name: 'get_bug_triage_options',
          arguments: { workspaceId: primaryWs.id, bugId: triageBug.id },
        })) as never,
      );
      const restOptions = await apiGet<BugTriageOptions>(
        qaUser,
        `/workspaces/${primaryWs.id}/bugs/${triageBug.id}/triage-options`,
      );
      assert.deepEqual(triageOptions, restOptions);
    });

    await withMcpClient(devBeToken, async (devClient) => {
      const allBugs = parseToolJson<McpListBugsResult>(
        (await devClient.callTool({
          name: 'list_bugs',
          arguments: { workspaceId: primaryWs.id },
        })) as never,
      );
      assert.deepEqual(
        allBugs.bugs.map((b) => b.id).sort(),
        devRestBugs.bugs.map((b) => b.id).sort(),
      );

      const assignedQueue = parseToolJson<McpListBugsResult>(
        (await devClient.callTool({
          name: 'list_bugs',
          arguments: { workspaceId: primaryWs.id, queue: 'assigned_work' },
        })) as never,
      );
      assert.ok(assignedQueue.bugs.some((b) => b.id === qaBug.id));
      assert.ok(!assignedQueue.bugs.some((b) => b.id === triageBug.id));

      const detail = parseToolJson<BugWithContext>(
        (await devClient.callTool({
          name: 'get_bug',
          arguments: { workspaceId: primaryWs.id, bugId: qaBug.id },
        })) as never,
      );
      assert.deepEqual(detail, restDetail.bug);
      assert.equal(detail.tickets?.count, 1);
      assert.deepEqual(detail.tickets?.items[0], {
        number: 901,
        title: 'Customer charged twice on retry',
        description: 'Safe summary description without reporter PII.',
        channel: 'whatsapp',
      });
      const serialized = JSON.stringify(detail);
      assert.ok(!serialized.includes('Budi Santoso Confidential'));
      assert.ok(!serialized.includes('CUST-SECRET-999'));

      await assert.rejects(
        () =>
          devClient.callTool({
            name: 'get_bug_triage_options',
            arguments: { workspaceId: primaryWs.id, bugId: triageBug.id },
          }),
        { code: -32602 },
      );
    });

    // AUTH-013 for Dev: readable on teamBug (has subtask on teamFeatureTask), forbidden on qaBug
    await withMcpClient(otherDevToken, async (otherDevClient) => {
      const teamDetail = parseToolJson<BugWithContext>(
        (await otherDevClient.callTool({
          name: 'get_bug',
          arguments: { workspaceId: primaryWs.id, bugId: teamBug.id },
        })) as never,
      );
      assert.equal(teamDetail.id, teamBug.id);

      const hiddenDetail = (await otherDevClient.callTool({
        name: 'get_bug',
        arguments: { workspaceId: primaryWs.id, bugId: qaBug.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(hiddenDetail.isError, true);
      assert.match(hiddenDetail.content[0]?.text ?? '', /FORBIDDEN/);
    });

    await withMcpClient(poToken, async (poClient) => {
      await assert.rejects(
        () =>
          poClient.callTool({
            name: 'get_bug_triage_options',
            arguments: { workspaceId: primaryWs.id, bugId: triageBug.id },
          }),
        { code: -32602 },
      );
    });

    await withMcpClient(supportToken, async (supportClient) => {
      await assert.rejects(
        () =>
          supportClient.callTool({
            name: 'list_bugs',
            arguments: { workspaceId: primaryWs.id },
          }),
        { code: -32602 },
      );
    });

    await withMcpClient(outsiderToken, async (outsiderClient) => {
      const emptyHub = parseToolJson<MyBugsResponse>(
        (await outsiderClient.callTool({
          name: 'list_my_bugs',
          arguments: {},
        })) as never,
      );
      assert.deepEqual(emptyHub, {
        bugs: [],
        counts: { needsTriage: 0, all: 0 },
        triageWorkspaceIds: [],
      });

      const deniedList = (await outsiderClient.callTool({
        name: 'list_bugs',
        arguments: { workspaceId: primaryWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(deniedList.isError, true);
      assert.match(deniedList.content[0]?.text ?? '', /^FORBIDDEN:/);
    });
  });

  test('P11 update_bug RBAC guards, atomic MCP audit, retest queue, retest history & activity parity (legacy & 2026-07-28)', async () => {
    // Negative RBAC & guard checks before mutations
    await withMcpClient(poToken, async (poClient) => {
      await assert.rejects(
        () =>
          poClient.callTool({
            name: 'update_bug',
            arguments: { workspaceId: primaryWs.id, bugId: qaBug.id, severity: 'critical' },
          }),
        { code: -32602 },
      );
    });

    await withMcpClient(otherDevToken, async (otherDevClient) => {
      const res = (await otherDevClient.callTool({
        name: 'update_bug',
        arguments: {
          workspaceId: primaryWs.id,
          bugId: qaBug.id,
          status: 'in_progress',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(res.isError, true);
      assert.match(res.content[0]?.text ?? '', /FORBIDDEN/);
    });

    await withMcpClient(devBeToken, async (devClient) => {
      const forbiddenField = (await devClient.callTool({
        name: 'update_bug',
        arguments: { workspaceId: primaryWs.id, bugId: qaBug.id, severity: 'critical' },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(forbiddenField.isError, true);
      assert.match(forbiddenField.content[0]?.text ?? '', /FORBIDDEN/);

      const forbiddenStatus = (await devClient.callTool({
        name: 'update_bug',
        arguments: { workspaceId: primaryWs.id, bugId: qaBug.id, status: 'verified' },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(forbiddenStatus.isError, true);
      assert.match(forbiddenStatus.content[0]?.text ?? '', /FORBIDDEN/);
    });

    await withMcpClient(qaToken, async (qaClient) => {
      const archivedRes = (await qaClient.callTool({
        name: 'update_bug',
        arguments: { workspaceId: archivedWs.id, bugId: archivedBug.id, severity: 'critical' },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedRes.isError, true);
      assert.match(archivedRes.content[0]?.text ?? '', /CONFLICT|archived/i);

      const unknownFieldRes = (await qaClient.callTool({
        name: 'update_bug',
        arguments: {
          workspaceId: primaryWs.id,
          bugId: qaBug.id,
          severity: 'critical',
          environment: 'production',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(unknownFieldRes.isError, true);
    });

    // Assigned Dev moves open -> in_progress & writes resolutionNotes via MCP (2026-07-28)
    await withMcpClient(devBeToken, async (devClient) => {
      const started = parseToolJson<BugWithContext>(
        (await devClient.callTool({
          name: 'update_bug',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: qaBug.id,
            status: 'in_progress',
            resolutionNotes: 'Acquiring row lock before settlement write.',
          },
        })) as never,
      );
      assert.equal(started.status, 'in_progress');
      assert.equal(started.resolutionNotes, 'Acquiring row lock before settlement write.');

      const resolved = parseToolJson<BugResolutionEvent>(
        (await devClient.callTool({
          name: 'record_bug_resolution',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: qaBug.id,
            candidateFingerprint: 'commit:p11-fix-1',
            resolutionNotes: 'Unique constraint enforced and tested.',
            evidenceLinks: [{ url: 'https://github.com/oneilreyand/qlickhub/pull/999' }],
          },
        })) as never,
      );
      assert.equal(resolved.sequence, 1);
    });

    // Retest queue filter sees resolved bug before verification + QA verifies retest
    await withMcpClient(qaToken, async (qaClient) => {
      const retestQueue = parseToolJson<McpListBugsResult>(
        (await qaClient.callTool({
          name: 'list_bugs',
          arguments: { workspaceId: primaryWs.id, queue: 'retest' },
        })) as never,
      );
      assert.ok(retestQueue.bugs.some((b) => b.id === qaBug.id));

      const fixCycle = parseToolJson<QaTestCycle>(
        (await qaClient.callTool({
          name: 'create_qa_test_cycle',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            qaSubtaskId: qaSubtask.id,
            candidateFingerprint: 'commit:p11-fix-1',
            build: '1.1.0-rc1',
            environment: 'staging',
          },
        })) as never,
      );
      assert.equal(fixCycle.status, 'in_progress');

      const retestStart = parseToolJson<BugRetestRun>(
        (await qaClient.callTool({
          name: 'start_bug_retest_run',
          arguments: { workspaceId: primaryWs.id, bugId: qaBug.id },
        })) as never,
      );
      const retestCompleted = parseToolJson<TestRun>(
        (await qaClient.callTool({
          name: 'record_test_result',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: testCaseRow.id,
            testRunId: retestStart.testRun.id,
            status: 'passed',
            actualResult: 'Duplicate key cleanly returned HTTP 409.',
            evidenceLinks: [{ url: 'https://vimeo.com/123456789', label: 'Retest capture' }],
          },
        })) as never,
      );
      assert.equal(retestCompleted.result?.status, 'passed');
    });

    // QA edits metadata + reassigns using legacy protocol mode
    await withMcpClient(
      qaToken,
      async (qaClient) => {
        const edited = parseToolJson<BugWithContext>(
          (await qaClient.callTool({
            name: 'update_bug',
            arguments: {
              workspaceId: primaryWs.id,
              bugId: qaBug.id,
              title: 'P11 Replay settlement returns 200 (Verified & Updated)',
              severity: 'critical',
              assigneeId: otherDevUser.id,
            },
          })) as never,
        );
        assert.equal(edited.title, 'P11 Replay settlement returns 200 (Verified & Updated)');
        assert.equal(edited.severity, 'critical');
        assert.equal(edited.assigneeId, otherDevUser.id);
      },
      'legacy',
    );

    // Inspect get_bug_retest_history + list_bug_activity parity and DB MCP audit metadata
    await withMcpClient(poToken, async (poClient) => {
      const [history, activityResult, restHistory, restActivity] = await Promise.all([
        poClient
          .callTool({
            name: 'get_bug_retest_history',
            arguments: { workspaceId: primaryWs.id, bugId: qaBug.id },
          })
          .then((res) => parseToolJson<BugRetestHistory>(res as never)),
        poClient
          .callTool({
            name: 'list_bug_activity',
            arguments: { workspaceId: primaryWs.id, bugId: qaBug.id },
          })
          .then((res) => parseToolJson<McpListBugActivityResult>(res as never)),
        apiGet<{ history: BugRetestHistory }>(
          poUser,
          `/workspaces/${primaryWs.id}/bugs/${qaBug.id}/retest-history`,
        ),
        apiGet<{ activity: BugActivity[] }>(
          poUser,
          `/workspaces/${primaryWs.id}/bugs/${qaBug.id}/activity`,
        ),
      ]);

      assert.equal(history.cycles.length, 1);
      assert.equal(history.cycles[0]!.retestAttempt?.outcome, 'verified');
      assert.deepEqual(history, restHistory.history);
      assert.deepEqual(activityResult.activity, restActivity.activity);

      const actions = activityResult.activity.map((item) => item.action);
      assert.ok(actions.includes('bug_work_started'));
      assert.ok(actions.includes('bug_updated'));
      assert.ok(actions.includes('bug_assigned'));
    });

    const p11AuditRows = await BugActivityModel.findAll({
      where: {
        workspaceId: primaryWs.id,
        bugId: qaBug.id,
        action: ['bug_work_started', 'bug_updated', 'bug_assigned'],
      },
    });
    assert.equal(p11AuditRows.length, 5);
    for (const row of p11AuditRows) {
      assert.deepEqual(
        {
          actorType: row.metadata?.actorType,
          via: row.metadata?.via,
          clientId: row.metadata?.clientId,
        },
        { actorType: 'agent', via: 'mcp', clientId },
        `expected MCP audit metadata on ${row.action}`,
      );
    }
  });
});
