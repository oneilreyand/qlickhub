import { z } from 'zod';
import {
  AssignmentConflictItemSchema,
  AssignmentConflictPreviewResponseSchema,
  CapacityScopeSchema,
  DeliveryCapacityRoleSchema,
} from './capacity.js';
import { DateStringSchema } from './dateFilter.js';
import {
  ApplyFeatureSpecResponseSchema,
  FeatureSpecPlanSchema,
  FeatureSpecPrdSchema,
  FeatureSpecTasksSchema,
  type FeatureSpecPlan,
  type FeatureSpecPrd,
  type FeatureSpecSectionEvaluation,
  type FeatureSpecTasks,
  evaluateFeatureSpecSection,
} from './featureSpec.js';
import {
  DeliveryAreaSchema,
  developerSupportsDeliveryArea,
  getTaskScheduleValidationIssue,
  type DeliveryArea,
} from './task.js';

/**
 * QLICKHUB-PRODUCT-MCP P2 (`AC-2.1`): canonical input, evaluation, and response contracts for
 * read-only grooming preview and Planner folder/spec reads.
 */

export const McpListFeatureFoldersInputSchema = z.object({
  workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
});
export type McpListFeatureFoldersInput = z.infer<typeof McpListFeatureFoldersInputSchema>;

export const McpGetFeatureSpecInputSchema = z.object({
  workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
  specId: z.string().uuid('specId must be a valid UUID.'),
});
export type McpGetFeatureSpecInput = z.infer<typeof McpGetFeatureSpecInputSchema>;

export const McpGroomedFeaturePreviewInputSchema = z.object({
  workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
  folderId: z.string().uuid('folderId must be a valid UUID.').nullable().optional(),
  plan: FeatureSpecPlanSchema.optional(),
  prd: FeatureSpecPrdSchema.optional(),
  tasks: FeatureSpecTasksSchema.optional(),
});
export type McpGroomedFeaturePreviewInput = z.infer<typeof McpGroomedFeaturePreviewInputSchema>;

export const GroomingValidationIssueSchema = z.object({
  path: z.string(),
  message: z.string(),
});
export type GroomingValidationIssue = z.infer<typeof GroomingValidationIssueSchema>;

export const FeatureSpecSectionCompletenessSummarySchema = z.object({
  total: z.number().int().min(0),
  missingFields: z.array(z.string()),
  complete: z.boolean(),
});

export const GroomingSubtaskConflictSchema = z.object({
  subtaskKey: z.string(),
  subtaskTitle: z.string().nullable(),
  assigneeId: z.string().uuid(),
  preview: AssignmentConflictPreviewResponseSchema,
});
export type GroomingSubtaskConflict = z.infer<typeof GroomingSubtaskConflictSchema>;

export const McpGroomedFeatureFolderSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  valid: z.boolean(),
  archived: z.boolean(),
});

export const McpGroomedFeaturePreviewSummarySchema = z.object({
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  workspaceArchived: z.boolean(),
  folder: McpGroomedFeatureFolderSummarySchema.nullable(),
  title: z.string().nullable(),
  startDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  requirementCount: z.number().int().min(0),
  acceptanceCriteriaCount: z.number().int().min(0),
  subtaskCount: z.number().int().min(0),
  assignedSubtaskCount: z.number().int().min(0),
  openSubtaskCount: z.number().int().min(0),
});
export type McpGroomedFeaturePreviewSummary = z.infer<typeof McpGroomedFeaturePreviewSummarySchema>;

export const McpGroomedFeaturePreviewResultSchema = z.object({
  readOnly: z.literal(true),
  valid: z.boolean(),
  readyToPublish: z.boolean(),
  missingFields: z.array(z.string()),
  validationErrors: z.array(GroomingValidationIssueSchema),
  completeness: z.object({
    plan: FeatureSpecSectionCompletenessSummarySchema,
    prd: FeatureSpecSectionCompletenessSummarySchema,
    tasks: FeatureSpecSectionCompletenessSummarySchema,
  }),
  summary: McpGroomedFeaturePreviewSummarySchema,
  assignmentConflicts: z.array(GroomingSubtaskConflictSchema),
});
export type McpGroomedFeaturePreviewResult = z.infer<typeof McpGroomedFeaturePreviewResultSchema>;

/**
 * QLICKHUB-PRODUCT-MCP P3 (`AC-3.1`–`AC-3.4`): atomic Feature publish input, receipt, and
 * canonical payload serializer for idempotency conflict detection (`keyFingerprint` vs digest).
 */
export const McpPublishFeatureInputSchema = z.object({
  workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
  folderId: z.string().uuid('folderId must be a valid UUID.').nullable().optional(),
  idempotencyKey: z.string().trim().min(1, 'idempotencyKey is required.').max(128),
  plan: FeatureSpecPlanSchema,
  prd: FeatureSpecPrdSchema,
  tasks: FeatureSpecTasksSchema,
});
export type McpPublishFeatureInput = z.infer<typeof McpPublishFeatureInputSchema>;

export const McpPublishFeatureResultSchema = ApplyFeatureSpecResponseSchema.extend({
  idempotencyKey: z.string(),
  featurePath: z.string(),
  featureUrl: z.string().url(),
});
export type McpPublishFeatureResult = z.infer<typeof McpPublishFeatureResultSchema>;

function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJsonKeys);
  if (value && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const entry = (value as Record<string, unknown>)[key];
      if (entry !== undefined) sorted[key] = sortJsonKeys(entry);
    }
    return sorted;
  }
  return value;
}

/** Deterministic payload representation used by P3 to detect changed payloads on key reuse. */
export function canonicalPublishPayloadString(input: {
  workspaceId: string;
  folderId?: string | null;
  plan: FeatureSpecPlan;
  prd: FeatureSpecPrd;
  tasks: FeatureSpecTasks;
}): string {
  return JSON.stringify(
    sortJsonKeys({
      workspaceId: input.workspaceId,
      folderId: input.folderId ?? null,
      plan: input.plan,
      prd: input.prd,
      tasks: input.tasks,
    }),
  );
}

/**
 * QLICKHUB-PRODUCT-MCP P6 (`AC-5.1`, `AC-5.2`, `K9 = a`, `AUTH-011`): canonical contracts and
 * delivery-area matching helper for Planner assignee discovery and schedule conflict preview.
 */
export function memberSupportsDeliveryArea(
  role: string,
  specialties: readonly string[],
  area: DeliveryArea,
): boolean {
  if (area === 'qa') return role === 'qa';
  return (
    role === 'dev' && (specialties.length === 0 || developerSupportsDeliveryArea(specialties, area))
  );
}

export const McpFindAvailableAssigneesInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    deliveryArea: DeliveryAreaSchema,
    startDate: DateStringSchema.optional(),
    dueDate: DateStringSchema.optional(),
    includeCrossWorkspaceConflicts: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if ((data.startDate && !data.dueDate) || (!data.startDate && data.dueDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'startDate and dueDate must both be provided together.',
        path: [data.startDate ? 'dueDate' : 'startDate'],
      });
      return;
    }
    const issue = getTaskScheduleValidationIssue(data.startDate, data.dueDate);
    if (issue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: issue.message,
        path: [issue.field],
      });
    }
  });
export type McpFindAvailableAssigneesInput = z.infer<typeof McpFindAvailableAssigneesInputSchema>;

export const McpAvailableAssigneeCandidateSchema = z
  .object({
    userId: z.string().uuid(),
    name: z.string(),
    email: z.string(),
    role: DeliveryCapacityRoleSchema,
    specialties: z.array(z.string()),
    hasUnclassifiedSpecialty: z.boolean(),
    hasConflict: z.boolean(),
    conflictCount: z.number().int().min(0),
    conflicts: z.array(AssignmentConflictItemSchema),
    unscheduledActiveCount: z.number().int().min(0),
    outsideWindowSubtaskCount: z.number().int().min(0),
    advisoryNote: z.string(),
  })
  .strict();
export type McpAvailableAssigneeCandidate = z.infer<typeof McpAvailableAssigneeCandidateSchema>;

export const McpFindAvailableAssigneesResultSchema = z
  .object({
    readOnly: z.literal(true),
    workspaceId: z.string().uuid(),
    deliveryArea: DeliveryAreaSchema,
    startDate: DateStringSchema.nullable(),
    dueDate: DateStringSchema.nullable(),
    scope: CapacityScopeSchema,
    totalCandidates: z.number().int().min(0),
    candidates: z.array(McpAvailableAssigneeCandidateSchema),
  })
  .strict();
export type McpFindAvailableAssigneesResult = z.infer<typeof McpFindAvailableAssigneesResultSchema>;

export const McpCheckAssignmentConflictInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    assigneeId: z.string().uuid('assigneeId must be a valid UUID.'),
    startDate: DateStringSchema,
    dueDate: DateStringSchema,
    excludeSubtaskId: z.string().uuid('excludeSubtaskId must be a valid UUID.').optional(),
  })
  .superRefine((data, ctx) => {
    const issue = getTaskScheduleValidationIssue(data.startDate, data.dueDate);
    if (issue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: issue.message,
        path: [issue.field],
      });
    }
  });
export type McpCheckAssignmentConflictInput = z.infer<typeof McpCheckAssignmentConflictInputSchema>;

export const McpCheckAssignmentConflictResultSchema =
  AssignmentConflictPreviewResponseSchema.extend({
    readOnly: z.literal(true),
    workspaceId: z.string().uuid(),
    advisoryOnly: z.literal(true),
  });
export type McpCheckAssignmentConflictResult = z.infer<
  typeof McpCheckAssignmentConflictResultSchema
>;

export interface EvaluatedGroomedFeatureDraft {
  plan: FeatureSpecPlan;
  prd: FeatureSpecPrd;
  tasks: FeatureSpecTasks;
  completeness: {
    plan: FeatureSpecSectionEvaluation;
    prd: FeatureSpecSectionEvaluation;
    tasks: FeatureSpecSectionEvaluation;
  };
  missingFields: string[];
  validationErrors: GroomingValidationIssue[];
  counts: {
    requirementCount: number;
    acceptanceCriteriaCount: number;
    subtaskCount: number;
    assignedSubtaskCount: number;
    openSubtaskCount: number;
  };
  validPlanSchedule: { startDate: string; dueDate: string } | null;
}

function validateOptionalDate(
  value: string | null | undefined,
  path: string,
  issues: GroomingValidationIssue[],
): string | null {
  if (!value) return null;
  const parsed = DateStringSchema.safeParse(value);
  if (!parsed.success) {
    issues.push({ path, message: parsed.error.issues[0]?.message ?? 'Invalid calendar date.' });
    return null;
  }
  return parsed.data;
}

function collectDuplicateKeyIssues(
  keys: string[],
  prefix: string,
  label: string,
  issues: GroomingValidationIssue[],
): void {
  const seen = new Set<string>();
  keys.forEach((key, index) => {
    if (seen.has(key)) {
      issues.push({ path: `${prefix}[${index}].key`, message: `Duplicate ${label} key "${key}".` });
      return;
    }
    seen.add(key);
  });
}

/**
 * Pure domain validator shared between P2 preview and contract tests (`AC-2.1`, ADR-036).
 * Reports all missing required fields and schedule/key consistency errors without throwing.
 */
export function evaluateGroomedFeatureDraft(draft: {
  plan?: FeatureSpecPlan;
  prd?: FeatureSpecPrd;
  tasks?: FeatureSpecTasks;
}): EvaluatedGroomedFeatureDraft {
  const plan = draft.plan ?? {};
  const prd = draft.prd ?? {};
  const tasks = draft.tasks ?? {};

  const planEval = evaluateFeatureSpecSection('plan', plan);
  const prdEval = evaluateFeatureSpecSection('prd', prd);
  const tasksEval = evaluateFeatureSpecSection('tasks', tasks, { prd });

  const validationErrors: GroomingValidationIssue[] = [];

  const planStart = validateOptionalDate(plan.startDate, 'plan.startDate', validationErrors);
  const planDue = validateOptionalDate(plan.dueDate, 'plan.dueDate', validationErrors);
  let validPlanSchedule: { startDate: string; dueDate: string } | null = null;
  if (plan.startDate || plan.dueDate) {
    const planIssue = getTaskScheduleValidationIssue(plan.startDate, plan.dueDate);
    if (planIssue) {
      validationErrors.push({ path: `plan.${planIssue.field}`, message: planIssue.message });
    } else if (planStart && planDue) {
      validPlanSchedule = { startDate: planStart, dueDate: planDue };
    }
  }

  const requirements = prd.requirements ?? [];
  collectDuplicateKeyIssues(
    requirements.map((row) => row.key),
    'prd.requirements',
    'Requirement',
    validationErrors,
  );

  const subtasks = tasks.subtasks ?? [];
  collectDuplicateKeyIssues(
    subtasks.map((row) => row.key),
    'tasks.subtasks',
    'Subtask',
    validationErrors,
  );

  let assignedSubtaskCount = 0;
  let openSubtaskCount = 0;

  subtasks.forEach((subtask, index) => {
    const base = `tasks.subtasks[${index}]`;
    if (subtask.assignmentMode === 'assigned') assignedSubtaskCount += 1;
    if (subtask.assignmentMode === 'open') {
      openSubtaskCount += 1;
      if (subtask.assigneeId) {
        validationErrors.push({
          path: `${base}.assigneeId`,
          message: 'An open subtask cannot name an assignee.',
        });
      }
    }

    const subStart = validateOptionalDate(subtask.startDate, `${base}.startDate`, validationErrors);
    const subDue = validateOptionalDate(subtask.dueDate, `${base}.dueDate`, validationErrors);
    if (subtask.startDate || subtask.dueDate) {
      const subIssue = getTaskScheduleValidationIssue(subtask.startDate, subtask.dueDate);
      if (subIssue) {
        validationErrors.push({ path: `${base}.${subIssue.field}`, message: subIssue.message });
      } else if (validPlanSchedule && subStart && subDue) {
        if (subStart < validPlanSchedule.startDate || subDue > validPlanSchedule.dueDate) {
          validationErrors.push({
            path: `${base}.dueDate`,
            message: `Subtask schedule (${subStart}–${subDue}) must fit within Plan schedule (${validPlanSchedule.startDate}–${validPlanSchedule.dueDate}).`,
          });
        }
      }
    }
  });

  const acceptanceCriteriaCount = requirements.reduce(
    (sum, requirement) => sum + (requirement.acceptanceCriteria?.length ?? 0),
    0,
  );

  return {
    plan,
    prd,
    tasks,
    completeness: { plan: planEval, prd: prdEval, tasks: tasksEval },
    missingFields: [
      ...planEval.missingFields,
      ...prdEval.missingFields,
      ...tasksEval.missingFields,
    ],
    validationErrors,
    counts: {
      requirementCount: requirements.length,
      acceptanceCriteriaCount,
      subtaskCount: subtasks.length,
      assignedSubtaskCount,
      openSubtaskCount,
    },
    validPlanSchedule,
  };
}
