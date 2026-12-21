import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CallToolResult, McpServer } from '@modelcontextprotocol/server';
import { findAgentForbiddenInputFields, type McpRoleCapabilities } from '@qlick/contracts';
import { registerMcpV2ReadTools } from '../mcpReadToolRegistrations.js';
import { registerMcpV3WriteTools } from '../mcpWriteToolRegistrations.js';
import { createBugMcp, triageBugMcp, updateBugMcp, updateTestCaseMcp } from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const actorId = '00000000-0000-4000-8000-000000000002';

const ALL_ROLES: McpRoleCapabilities = {
  hasNonSupportActiveMembership: true,
  hasOnlySupportMembership: false,
  isPlanner: true,
  isDeveloper: true,
  isQa: true,
  isLeader: true,
  canReadSupportTickets: true,
  canLinkTicketBugs: true,
};

type StandardJsonSchema = {
  '~standard': { jsonSchema: { input: (options: { target: string }) => JsonObject } };
};
type JsonObject = { properties?: Record<string, JsonObject>; [key: string]: unknown };

/** Collects every tool the v2 read and v3 write registries expose, with its input JSON schema. */
function collectTools(capabilities: McpRoleCapabilities): Map<string, JsonObject> {
  const tools = new Map<string, JsonObject>();
  const fakeServer = {
    registerTool(name: string, config: { inputSchema?: StandardJsonSchema }) {
      const schema = config.inputSchema
        ? config.inputSchema['~standard'].jsonSchema.input({ target: 'draft-2020-12' })
        : {};
      tools.set(name, schema);
    },
  } as unknown as McpServer;
  const guarded = async (): Promise<CallToolResult> => ({ content: [] });
  registerMcpV2ReadTools(fakeServer, actorId, capabilities, guarded);
  registerMcpV3WriteTools(fakeServer, actorId, undefined, capabilities, guarded);
  return tools;
}

describe('QA-KPI-DATA KD-P1 MCP (AI-021, QA-012; no database)', () => {
  test('AI-021: no read or write tool accepts a KPI figure, gate, Go/No-Go or release date', () => {
    const tools = collectTools(ALL_ROLES);
    assert.ok(tools.size > 30, `expected the full tool registry, got ${tools.size}`);
    const offending: string[] = [];
    for (const [name, schema] of tools) {
      const fields = Object.keys(schema.properties ?? {});
      for (const field of findAgentForbiddenInputFields(fields)) offending.push(`${name}.${field}`);
    }
    assert.deepEqual(offending, []);
  });

  test('AI-021 detector catches KPI-figure field names', () => {
    assert.deepEqual(
      findAgentForbiddenInputFields([
        'kpiScore',
        'gateOk',
        'releasedAt',
        'qaDecision',
        'numerator',
        'title',
        'criticalRisk',
        'scope',
      ]),
      ['kpiScore', 'gateOk', 'releasedAt', 'qaDecision', 'numerator'],
    );
  });

  test('QA sees update_test_case; criticalRisk and scope are exposed to agents', () => {
    const qaOnly = collectTools({
      ...ALL_ROLES,
      isPlanner: false,
      isDeveloper: false,
      isLeader: false,
    });
    assert.ok(qaOnly.has('update_test_case'));
    assert.equal(qaOnly.get('update_test_case')?.properties?.criticalRisk?.type, 'boolean');
    assert.equal(qaOnly.get('create_test_case')?.properties?.criticalRisk?.type, 'boolean');
    assert.ok(qaOnly.get('create_bug')?.properties?.scope);
    assert.ok(qaOnly.get('triage_bug')?.properties?.scope);
    const devOnly = collectTools({ ...ALL_ROLES, isPlanner: false, isQa: false, isLeader: false });
    assert.equal(devOnly.has('update_test_case'), false);
  });

  test('update_test_case rejects unknown (KPI) fields and empty updates before the database', async () => {
    await assert.rejects(
      () =>
        updateTestCaseMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: validUuid,
          kpiScore: 3,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => updateTestCaseMcp(actorId, { workspaceId: validUuid, testCaseId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateTestCaseMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: validUuid,
          criticalRisk: 'yes',
        }),
      /BAD_REQUEST:/,
    );
  });

  test('triage_bug needs scope only for accept; create_bug rejects an unknown scope', async () => {
    await assert.rejects(
      () =>
        triageBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          outcome: 'accept',
          severity: 'high',
          assigneeId: validUuid,
        }),
      /scope is required/,
    );
    await assert.rejects(
      () =>
        triageBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          outcome: 'not_a_bug',
          note: 'Expected behaviour',
          scope: 'in_scope',
        }),
      /only allowed when outcome is accept/,
    );
    await assert.rejects(
      () =>
        createBugMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: validUuid,
          title: 'Refund amount wrong',
          reproductionDetails: 'Steps',
          scope: 'partly',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          kpiScore: 5,
        }),
      /BAD_REQUEST:/,
    );
  });
});
