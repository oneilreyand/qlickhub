import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import {
  MCP_AGENT_FORBIDDEN_INPUT_FIELDS,
  MCP_P16_TOOL_VISIBILITY,
  type TicketDetail,
  type TicketListResponse,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AuthSessionModel,
  BugActivityModel,
  BugModel,
  NotificationOutboxModel,
  SupportTicketModel,
  TaskActivityModel,
  TaskModel,
  TicketBugLinkModel,
  TicketEventModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import {
  getTicketMcp,
  getWorkspaceMcp,
  listNotificationsMcp,
  listTasksMcp,
} from '../mcpReadService.js';
import {
  addTicketNoteMcp,
  convertTicketToBugMcp,
  createTicketMcp,
  linkTicketBugMcp,
  updateMyCapacityMcp,
  updateTicketStatusMcp,
} from '../mcpWriteService.js';

const COOKIE_SECRET = 'p16-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54817/callback';

const P16_READ_TOOLS = ['list_tickets', 'get_ticket'] as const;
const P16_SUPPORT_WRITE_TOOLS = [
  'create_ticket',
  'update_ticket_status',
  'add_ticket_note',
] as const;
const P16_BUG_LINK_WRITE_TOOLS = ['convert_ticket_to_bug', 'link_ticket_bug'] as const;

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
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

function parseToolJson<T>(result: { isError?: boolean; content: Array<{ text?: string }> }): T {
  assert.notEqual(result.isError, true, result.content[0]?.text ?? 'unexpected MCP tool error');
  return JSON.parse(result.content[0]?.text ?? '{}') as T;
}

describe('MCP P16 USER-TICKETS integration (OAuth + K4 + ADR-049 + ADR-052 + AI-021)', () => {
  let server: Server;
  let baseUrl = '';
  let apiBaseUrl = '';
  let resourceUrl = '';
  let issuerUrl = '';
  let clientId = '';

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;
  let foreignOwnerUser: UserModel;

  let ownerToken = '';
  let poToken = '';
  let devToken = '';
  let qaToken = '';
  let supportToken = '';

  let primaryWs: WorkspaceModel;
  let foreignWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;
  let featureTask: TaskModel;
  let existingBug: BugModel;
  let rejectedBug: BugModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P16-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p16-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:54817/')) {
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
    const sid = await sessionManager.createSession(user.id, 'P16 Parity', '127.0.0.1');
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
  ): Promise<T> {
    const client = new Client(
      { name: 'p16-integration-client', version: '1.0.0' },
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
      kid: 'p16-test-es256',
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
    [ownerUser, poUser, devUser, qaUser, supportUser, foreignOwnerUser] = await Promise.all([
      UserModel.create({
        email: `mcp_p16_owner_${stamp}@example.com`,
        passwordHash,
        name: 'P16 Owner',
        role: 'owner',
      }),
      UserModel.create({
        email: `mcp_p16_po_${stamp}@example.com`,
        passwordHash,
        name: 'P16 PO',
        role: 'po',
      }),
      UserModel.create({
        email: `mcp_p16_dev_${stamp}@example.com`,
        passwordHash,
        name: 'P16 Dev',
        role: 'dev',
      }),
      UserModel.create({
        email: `mcp_p16_qa_${stamp}@example.com`,
        passwordHash,
        name: 'P16 QA',
        role: 'qa',
      }),
      UserModel.create({
        email: `mcp_p16_support_${stamp}@example.com`,
        passwordHash,
        name: 'P16 Support',
        role: 'viewer',
      }),
      UserModel.create({
        email: `mcp_p16_foreign_owner_${stamp}@example.com`,
        passwordHash,
        name: 'P16 Foreign Owner',
        role: 'owner',
      }),
    ]);

    [primaryWs, foreignWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P16 Primary Workspace',
        slug: `p16-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P16 Foreign Workspace',
        slug: `p16-foreign-${stamp}`,
        ownerId: foreignOwnerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P16 Archived Workspace',
        slug: `p16-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: foreignWs.id, userId: foreignOwnerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: archivedWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: archivedWs.id, userId: supportUser.id, role: 'support' },
    ]);

    primaryFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'P16 Checkout',
      createdBy: poUser.id,
    });

    featureTask = await TaskModel.create({
      workspaceId: primaryWs.id,
      folderId: primaryFolder.id,
      title: 'P16 Checkout Feature',
      description: 'Feature hosting existing Bugs for ticket linking',
      status: 'in_progress',
      reporterId: poUser.id,
    });

    [existingBug, rejectedBug] = await Promise.all([
      BugModel.create({
        workspaceId: primaryWs.id,
        featureTaskId: featureTask.id,
        requirementId: null,
        title: 'P16 Existing Open Bug',
        severity: 'high',
        scope: 'in_scope',
        environment: 'production',
        source: 'user_ticket',
        status: 'open',
        reproductionDetails: 'Reproduces on checkout confirm',
        createdBy: qaUser.id,
        assigneeId: devUser.id,
      }),
      BugModel.create({
        workspaceId: primaryWs.id,
        featureTaskId: featureTask.id,
        requirementId: null,
        title: 'P16 Rejected Bug',
        severity: 'low',
        scope: 'out_of_scope',
        environment: 'production',
        source: 'user_ticket',
        status: 'rejected',
        triageOutcome: 'not_a_bug',
        triageNote: 'Duplicate report',
        triagedBy: qaUser.id,
        triagedAt: new Date(),
        reproductionDetails: 'Not reproducible',
        createdBy: qaUser.id,
        assigneeId: devUser.id,
      }),
    ]);

    const reg = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P16 Tickets Client',
        redirect_uris: [REDIRECT_REGISTERED],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: 'mcp',
      }),
    });
    assert.equal(reg.status, 201);
    clientId = ((await reg.json()) as { client_id: string }).client_id;

    [ownerToken, poToken, devToken, qaToken, supportToken] = await Promise.all([
      mintToken(ownerUser),
      mintToken(poUser),
      mintToken(devUser),
      mintToken(qaUser),
      mintToken(supportUser),
    ]);
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    Object.assign(process.env, saved);
    Object.assign(env, savedEnvConfig);

    const wsIds = [primaryWs?.id, foreignWs?.id, archivedWs?.id].filter(Boolean);
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devUser?.id,
      qaUser?.id,
      supportUser?.id,
      foreignOwnerUser?.id,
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
      await TicketBugLinkModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await SupportTicketModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkFolderModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberModel.unscoped().destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceModel.destroy({ where: { id: wsIds }, force: true });
    }
    if (userIds.length > 0) {
      await AuthSessionModel.destroy({ where: { userId: userIds } });
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('K4 role-filtered tools/list: Owner 116 / PO 89 / Dev 65 / QA 100 / support 8, annotations, & AI-021', async () => {
    const inspectTools = (token: string) =>
      withMcpClient(token, async (client) => {
        const listed = await client.listTools();
        return new Map(listed.tools.map((tool) => [tool.name, tool]));
      });

    const [ownerMap, poMap, devMap, qaMap, supportMap] = await Promise.all([
      inspectTools(ownerToken),
      inspectTools(poToken),
      inspectTools(devToken),
      inspectTools(qaToken),
      inspectTools(supportToken),
    ]);

    assert.equal(ownerMap.size, 116);
    assert.equal(poMap.size, 89);
    assert.equal(devMap.size, 65);
    assert.equal(qaMap.size, 100);
    assert.deepEqual(
      [...supportMap.keys()].sort(),
      [
        'add_ticket_note',
        'create_ticket',
        'get_my_profile',
        'get_my_work_queue',
        'get_ticket',
        'list_my_workspaces',
        'list_tickets',
        'update_ticket_status',
      ],
    );

    for (const readName of P16_READ_TOOLS) {
      assert.equal(ownerMap.get(readName)?.annotations?.readOnlyHint, true);
      assert.equal(qaMap.get(readName)?.annotations?.readOnlyHint, true);
      assert.equal(supportMap.get(readName)?.annotations?.readOnlyHint, true);
      assert.ok(!poMap.has(readName), `PO must NOT see ${readName}`);
      assert.ok(!devMap.has(readName), `Dev must NOT see ${readName}`);
    }

    for (const writeName of P16_SUPPORT_WRITE_TOOLS) {
      const supportTool = supportMap.get(writeName);
      assert.ok(supportTool, `Support must see ${writeName}`);
      assert.equal(supportTool.annotations?.readOnlyHint, false);
      assert.equal(supportTool.annotations?.destructiveHint, false);
      assert.match(supportTool.description ?? '', /confirmation/i);
      assert.ok(ownerMap.has(writeName));
      assert.ok(qaMap.has(writeName));
      assert.ok(!poMap.has(writeName), `PO must NOT see ${writeName}`);
      assert.ok(!devMap.has(writeName), `Dev must NOT see ${writeName}`);
    }

    for (const linkName of P16_BUG_LINK_WRITE_TOOLS) {
      const qaTool = qaMap.get(linkName);
      assert.ok(qaTool, `QA must see ${linkName}`);
      assert.equal(qaTool.annotations?.readOnlyHint, false);
      assert.equal(qaTool.annotations?.destructiveHint, false);
      assert.match(qaTool.description ?? '', /confirmation/i);
      assert.ok(ownerMap.has(linkName));
      assert.ok(!supportMap.has(linkName), `Support must NOT see ${linkName}`);
      assert.ok(!poMap.has(linkName), `PO must NOT see ${linkName}`);
      assert.ok(!devMap.has(linkName), `Dev must NOT see ${linkName}`);
    }

    for (const rule of MCP_P16_TOOL_VISIBILITY) {
      const tool = ownerMap.get(rule.name);
      assert.ok(tool);
      const props = Object.keys(
        (tool.inputSchema as { properties?: Record<string, unknown> }).properties ?? {},
      );
      for (const banned of MCP_AGENT_FORBIDDEN_INPUT_FIELDS) {
        assert.ok(!props.includes(banned), `P16 tool ${rule.name} must not expose ${banned}`);
      }
    }
  });

  test('Support creates/reads/updates/notes tickets with REST parity and MCP audit metadata, while refused on bug-linking and non-ticket tools', async () => {
    const reportedAt = '2026-12-20T09:15:00.000Z';
    let ticket1!: TicketDetail;
    let ticket2!: TicketDetail;

    await withMcpClient(supportToken, async (client) => {
      ticket1 = parseToolJson<TicketDetail>(
        (await client.callTool({
          name: 'create_ticket',
          arguments: {
            workspaceId: primaryWs.id,
            title: 'Payment timeout di checkout',
            description: 'Timeout setelah klik Bayar sekarang',
            severity: 'high',
            channel: 'whatsapp',
            reportedAt,
            reporterName: 'Rina Pelanggan',
            customerRef: 'CUS-901',
          },
        })) as never,
      );
      assert.equal(ticket1.number, 1);
      assert.equal(ticket1.receivedAt, reportedAt);
      assert.equal(ticket1.reporterName, 'Rina Pelanggan');
      assert.equal(ticket1.status, 'new');

      ticket2 = parseToolJson<TicketDetail>(
        (await client.callTool({
          name: 'create_ticket',
          arguments: {
            workspaceId: primaryWs.id,
            title: 'Invoice tidak terkirim',
            description: 'Email invoice belum diterima',
            severity: 'medium',
            channel: 'email',
            reporterName: 'Dodi User',
          },
        })) as never,
      );
      assert.equal(ticket2.number, 2);
      assert.ok(Date.parse(ticket2.receivedAt) > Date.parse(reportedAt));

      const mcpList = parseToolJson<TicketListResponse>(
        (await client.callTool({
          name: 'list_tickets',
          arguments: { workspaceId: primaryWs.id, view: 'all', q: 'Rina' },
        })) as never,
      );
      const restList = await apiGet<TicketListResponse>(
        supportUser,
        `/workspaces/${primaryWs.id}/tickets?view=all&q=Rina`,
      );
      assert.deepEqual(mcpList, restList);

      const mcpDetail = parseToolJson<TicketDetail>(
        (await client.callTool({
          name: 'get_ticket',
          arguments: { workspaceId: primaryWs.id, number: 1 },
        })) as never,
      );
      const restDetail = await apiGet<{ ticket: TicketDetail }>(
        supportUser,
        `/workspaces/${primaryWs.id}/tickets/1`,
      );
      assert.deepEqual(mcpDetail, restDetail.ticket);

      const reviewed = parseToolJson<TicketDetail>(
        (await client.callTool({
          name: 'update_ticket_status',
          arguments: { workspaceId: primaryWs.id, number: 1, status: 'in_review' },
        })) as never,
      );
      assert.equal(reviewed.status, 'in_review');

      const noted = parseToolJson<TicketDetail>(
        (await client.callTool({
          name: 'add_ticket_note',
          arguments: {
            workspaceId: primaryWs.id,
            number: 1,
            kind: 'reply',
            body: 'Tim teknis sedang memeriksa timeout pembayaran.',
          },
        })) as never,
      );
      assert.equal(noted.events.length, 3);
      assert.equal(noted.events[2].type, 'reply');

      const closed = parseToolJson<TicketDetail>(
        (await client.callTool({
          name: 'update_ticket_status',
          arguments: {
            workspaceId: primaryWs.id,
            number: 2,
            status: 'closed',
            closeReason: 'Spam / salah alamat',
          },
        })) as never,
      );
      assert.equal(closed.status, 'closed');
      assert.equal(closed.closeReason, 'Spam / salah alamat');
    });

    const events = await TicketEventModel.findAll({
      where: { ticketId: ticket1.id },
      order: [['createdAt', 'ASC']],
    });
    for (const event of events) {
      assert.equal(event.payloadJson.actorType, 'agent');
      assert.equal(event.payloadJson.via, 'mcp');
      assert.equal(event.payloadJson.clientId, clientId);
    }

    // Support cannot link/convert Bugs or access non-ticket MCP tools
    await assert.rejects(
      () =>
        convertTicketToBugMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          number: 1,
          useProductionFixes: true,
          severity: 'high',
          scope: 'in_scope',
          assigneeId: devUser.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        linkTicketBugMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          number: 1,
          bugId: existingBug.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () => getWorkspaceMcp(supportUser.id, { workspaceId: primaryWs.id }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () => listTasksMcp(supportUser.id, { workspaceId: primaryWs.id }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () => listNotificationsMcp(supportUser.id, {}),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () => updateMyCapacityMcp(supportUser.id, { weeklyPoints: 10 }),
      /FORBIDDEN:/,
    );
  });

  test('QA converts/links ticket Bugs with atomic MCP audit in ticket_events & bug_activities and resolves only after Bugs verified', async () => {
    const ticket3 = await createTicketMcp(
      supportUser.id,
      {
        workspaceId: primaryWs.id,
        title: 'QRIS callback telat',
        description: 'Status bayar tertahan 10 menit',
        severity: 'critical',
        channel: 'phone',
        reporterName: 'Siti Merchant',
      },
      { clientId },
    );
    assert.equal(ticket3.number, 3);

    let converted!: TicketDetail;
    await withMcpClient(qaToken, async (client) => {
      converted = parseToolJson<TicketDetail>(
        (await client.callTool({
          name: 'convert_ticket_to_bug',
          arguments: {
            workspaceId: primaryWs.id,
            number: 3,
            useProductionFixes: true,
            severity: 'critical',
            scope: 'in_scope',
            assigneeId: devUser.id,
          },
        })) as never,
      );
    });

    assert.equal(converted.status, 'in_progress');
    assert.equal(converted.linkedBugs.length, 1);
    const createdBugId = converted.linkedBugs[0].id;
    const bugRow = await BugModel.findByPk(createdBugId);
    assert.ok(bugRow);
    assert.equal(bugRow.source, 'user_ticket');
    assert.equal(bugRow.environment, 'production');

    const prodFixesFeature = await TaskModel.findByPk(bugRow.featureTaskId);
    assert.equal(prodFixesFeature?.systemKind, 'production_fixes');

    const bugActivities = await BugActivityModel.findAll({ where: { bugId: createdBugId } });
    assert.ok(bugActivities.length >= 1);
    assert.equal(bugActivities[0].metadata?.actorType, 'agent');
    assert.equal(bugActivities[0].metadata?.via, 'mcp');
    assert.equal(bugActivities[0].metadata?.clientId, clientId);

    const linkedEvents = await TicketEventModel.findAll({
      where: { ticketId: ticket3.id, type: 'linked_bug' },
    });
    assert.equal(linkedEvents.length, 1);
    assert.equal(linkedEvents[0].payloadJson.via, 'mcp');
    assert.equal(linkedEvents[0].payloadJson.clientId, clientId);

    // Reject duplicate link and rejected Bug link
    await assert.rejects(
      () =>
        linkTicketBugMcp(qaUser.id, {
          workspaceId: primaryWs.id,
          number: 3,
          bugId: createdBugId,
        }),
      /CONFLICT:/,
    );
    await assert.rejects(
      () =>
        linkTicketBugMcp(qaUser.id, {
          workspaceId: primaryWs.id,
          number: 3,
          bugId: rejectedBug.id,
        }),
      /CONFLICT:/,
    );

    // Link existing open Bug to ticket #1 (in_review -> in_progress)
    const linked = await linkTicketBugMcp(
      qaUser.id,
      {
        workspaceId: primaryWs.id,
        number: 1,
        bugId: existingBug.id,
      },
      { clientId },
    );
    assert.equal(linked.status, 'in_progress');
    assert.equal(linked.linkedBugs.length, 1);

    // Cannot resolve while linked Bug is not verified
    await assert.rejects(
      () =>
        updateTicketStatusMcp(qaUser.id, {
          workspaceId: primaryWs.id,
          number: 1,
          status: 'resolved',
        }),
      /CONFLICT:/,
    );

    // Verify linked Bug, then resolve succeeds
    const verifiedAt = new Date();
    await existingBug.update({ status: 'verified', resolvedAt: verifiedAt, verifiedAt });
    const resolved = await updateTicketStatusMcp(
      ownerUser.id,
      {
        workspaceId: primaryWs.id,
        number: 1,
        status: 'resolved',
      },
      { clientId },
    );
    assert.equal(resolved.status, 'resolved');
  });

  test('PO & Dev are denied all ticket tools (including on archived Workspaces without leaking archived state), and archived writes fail with CONFLICT:', async () => {
    for (const user of [poUser, devUser]) {
      await assert.rejects(
        () => getTicketMcp(user.id, { workspaceId: primaryWs.id, number: 1 }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          createTicketMcp(user.id, {
            workspaceId: archivedWs.id,
            title: 'Should not leak archived',
            description: 'Denied by role first',
            severity: 'low',
            channel: 'email',
            reporterName: 'Hidden',
          }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          updateTicketStatusMcp(user.id, {
            workspaceId: archivedWs.id,
            number: 1,
            status: 'in_review',
          }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          addTicketNoteMcp(user.id, {
            workspaceId: archivedWs.id,
            number: 1,
            kind: 'note',
            body: 'No PII leak',
          }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          linkTicketBugMcp(user.id, {
            workspaceId: primaryWs.id,
            number: 1,
            bugId: existingBug.id,
          }),
        /FORBIDDEN:/,
      );
    }

    // Foreign Workspace access refused
    await assert.rejects(
      () => getTicketMcp(supportUser.id, { workspaceId: foreignWs.id, number: 1 }),
      /FORBIDDEN:/,
    );

    // Authorized roles on archived Workspace hit CONFLICT:
    await assert.rejects(
      () =>
        createTicketMcp(supportUser.id, {
          workspaceId: archivedWs.id,
          title: 'Archived ticket attempt',
          description: 'Must conflict',
          severity: 'low',
          channel: 'email',
          reporterName: 'Archived Reporter',
        }),
      /CONFLICT:/,
    );
    await assert.rejects(
      () =>
        convertTicketToBugMcp(qaUser.id, {
          workspaceId: archivedWs.id,
          number: 1,
          useProductionFixes: true,
          severity: 'low',
          scope: 'in_scope',
          assigneeId: devUser.id,
        }),
      /CONFLICT:/,
    );
  });
});
