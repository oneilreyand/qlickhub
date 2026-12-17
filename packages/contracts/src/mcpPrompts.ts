import { z } from 'zod';
import type { McpRoleCapabilities } from './mcpRead.js';

/**
 * QLICKHUB-PRODUCT-MCP P9 (`K8 = A`, `K4`, `K3 = a`, `K6`, `ADR-052`):
 * Canonical prompt catalog, K4 role-filtered visibility, and strict optional argument schemas
 * for Qlick Hub MCP prompts. Prompt guidance links canonical SSoT documents instead of copying
 * policy prose.
 */

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

const OptionalPromptUuidSchema = z.preprocess(
  emptyToUndefined,
  z.string().uuid('Identifier must be a valid UUID.').optional(),
);

const OptionalPromptFocusSchema = z.preprocess(
  emptyToUndefined,
  z.string().max(500, 'Prompt focus must be at most 500 characters.').optional(),
);

export const MCP_PROMPT_NAMES = [
  'planner_grooming',
  'developer_subtask',
  'qa_verification',
  'leader_overview',
] as const;

export const McpPromptNameSchema = z.enum(MCP_PROMPT_NAMES);
export type McpPromptName = z.infer<typeof McpPromptNameSchema>;

export const McpPlannerGroomingPromptArgsSchema = z
  .object({
    workspaceId: OptionalPromptUuidSchema,
    featureGoal: OptionalPromptFocusSchema,
  })
  .strict();
export type McpPlannerGroomingPromptArgs = z.infer<typeof McpPlannerGroomingPromptArgsSchema>;

export const McpTaskPromptArgsSchema = z
  .object({
    workspaceId: OptionalPromptUuidSchema,
    taskId: OptionalPromptUuidSchema,
  })
  .strict();
export type McpTaskPromptArgs = z.infer<typeof McpTaskPromptArgsSchema>;

export const McpLeaderOverviewPromptArgsSchema = z
  .object({
    workspaceId: OptionalPromptUuidSchema,
  })
  .strict();
export type McpLeaderOverviewPromptArgs = z.infer<typeof McpLeaderOverviewPromptArgsSchema>;

export const MCP_PROMPT_VISIBILITY: ReadonlyArray<{
  name: McpPromptName;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'planner_grooming', isVisible: (c) => c.isPlanner },
  { name: 'developer_subtask', isVisible: (c) => c.isDeveloper },
  { name: 'qa_verification', isVisible: (c) => c.isQa },
  { name: 'leader_overview', isVisible: (c) => c.isLeader },
];

/** Derives K4-visible MCP prompt names from persisted Workspace role capabilities. */
export function deriveVisibleMcpPromptNames(caps: McpRoleCapabilities): McpPromptName[] {
  return MCP_PROMPT_VISIBILITY.filter((entry) => entry.isVisible(caps)).map((entry) => entry.name);
}
