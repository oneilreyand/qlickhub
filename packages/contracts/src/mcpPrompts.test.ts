import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  deriveMcpRoleCapabilities,
  deriveVisibleMcpPromptNames,
  MCP_PROMPT_VISIBILITY,
  McpLeaderOverviewPromptArgsSchema,
  McpPlannerGroomingPromptArgsSchema,
  McpPromptNameSchema,
  McpTaskPromptArgsSchema,
} from './index.js';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';

describe('MCP P9 K8 prompt contracts & K4 visibility map', () => {
  test('validates prompt names and strict optional arguments', () => {
    assert.equal(McpPromptNameSchema.parse('planner_grooming'), 'planner_grooming');
    assert.throws(() => McpPromptNameSchema.parse('qa_signoff'));

    assert.deepEqual(McpPlannerGroomingPromptArgsSchema.parse({}), {});
    assert.deepEqual(
      McpPlannerGroomingPromptArgsSchema.parse({
        workspaceId: `  ${UUID_1}  `,
        featureGoal: '  Release billing v4  ',
      }),
      {
        workspaceId: UUID_1,
        featureGoal: 'Release billing v4',
      },
    );
    // Blank optional client inputs normalize cleanly to undefined.
    assert.deepEqual(
      McpPlannerGroomingPromptArgsSchema.parse({ workspaceId: '   ', featureGoal: '' }),
      { workspaceId: undefined, featureGoal: undefined },
    );
    assert.throws(() => McpPlannerGroomingPromptArgsSchema.parse({ workspaceId: 'not-a-uuid' }));
    assert.throws(() => McpPlannerGroomingPromptArgsSchema.parse({ featureGoal: 'a'.repeat(501) }));
    assert.throws(() => McpPlannerGroomingPromptArgsSchema.parse({ autoPublish: true }));

    assert.deepEqual(McpTaskPromptArgsSchema.parse({ workspaceId: UUID_1, taskId: UUID_2 }), {
      workspaceId: UUID_1,
      taskId: UUID_2,
    });
    assert.throws(() => McpTaskPromptArgsSchema.parse({ taskId: 'bad-id' }));
    assert.throws(() => McpTaskPromptArgsSchema.parse({ unexpected: 'x' }));

    assert.deepEqual(McpLeaderOverviewPromptArgsSchema.parse({ workspaceId: UUID_1 }), {
      workspaceId: UUID_1,
    });
    assert.throws(() => McpLeaderOverviewPromptArgsSchema.parse({ workspaceId: '123' }));
  });

  test('filters K8 prompts per Workspace role and excludes archived or support-only memberships (K4)', () => {
    assert.equal(MCP_PROMPT_VISIBILITY.length, 4);

    assert.deepEqual(deriveVisibleMcpPromptNames(deriveMcpRoleCapabilities([{ role: 'owner' }])), [
      'planner_grooming',
      'leader_overview',
    ]);
    assert.deepEqual(deriveVisibleMcpPromptNames(deriveMcpRoleCapabilities([{ role: 'admin' }])), [
      'planner_grooming',
      'leader_overview',
    ]);
    assert.deepEqual(deriveVisibleMcpPromptNames(deriveMcpRoleCapabilities([{ role: 'po' }])), [
      'planner_grooming',
    ]);
    assert.deepEqual(deriveVisibleMcpPromptNames(deriveMcpRoleCapabilities([{ role: 'dev' }])), [
      'developer_subtask',
    ]);
    assert.deepEqual(deriveVisibleMcpPromptNames(deriveMcpRoleCapabilities([{ role: 'qa' }])), [
      'qa_verification',
    ]);
    assert.deepEqual(
      deriveVisibleMcpPromptNames(
        deriveMcpRoleCapabilities([
          { role: 'po' },
          { role: 'dev' },
          { role: 'qa', archived: true },
        ]),
      ),
      ['planner_grooming', 'developer_subtask'],
    );
    assert.deepEqual(
      deriveVisibleMcpPromptNames(deriveMcpRoleCapabilities([{ role: 'support' }])),
      [],
    );
    assert.deepEqual(
      deriveVisibleMcpPromptNames(deriveMcpRoleCapabilities([{ role: 'owner', archived: true }])),
      [],
    );
  });
});
