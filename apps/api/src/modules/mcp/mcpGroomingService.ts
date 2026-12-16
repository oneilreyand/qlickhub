import { Op } from 'sequelize';
import {
  evaluateGroomedFeatureDraft,
  McpCheckAssignmentConflictInputSchema,
  McpCheckAssignmentConflictResultSchema,
  McpFindAvailableAssigneesInputSchema,
  McpFindAvailableAssigneesResultSchema,
  McpGetFeatureSpecInputSchema,
  McpGroomedFeaturePreviewInputSchema,
  McpGroomedFeaturePreviewResultSchema,
  McpListFeatureFoldersInputSchema,
  McpPublishFeatureInputSchema,
  McpPublishFeatureResultSchema,
  memberSupportsDeliveryArea,
  type AssignmentConflictItem,
  type AssignmentConflictPreviewResponse,
  type FeatureSpec,
  type FolderTreeNode,
  type GroomingSubtaskConflict,
  type GroomingValidationIssue,
  type McpCheckAssignmentConflictResult,
  type McpFindAvailableAssigneesResult,
  type McpGroomedFeaturePreviewResult,
  type McpPublishFeatureResult,
} from '@qlick/contracts';
import { env } from '../../config/env.js';
import { WorkFolderModel, WorkspaceMemberModel, WorkspaceModel } from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { isPlanner } from '../../policies/shared.js';
import { capacityService } from '../capacity/capacityService.js';
import { featureSpecService } from '../featureSpecs/featureSpecService.js';
import { folderService } from '../folders/folderService.js';

function parseOrBadRequest<T>(
  schema: {
    safeParse(input: unknown):
      | { success: true; data: T }
      | {
          success: false;
          error: { issues: Array<{ path: Array<string | number>; message: string }> };
        };
  },
  rawInput: unknown,
): T {
  const parsed = schema.safeParse(rawInput);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
  throw new Error(`BAD_REQUEST: ${path}${issue?.message ?? 'Invalid input.'}`);
}

export async function requirePlannerMember(workspaceId: string, actorId: string) {
  const membership = await requireActiveMember(workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only a Planner (owner, admin, or po) can access planning tools.');
  }
  return membership;
}

export async function listPlannerFeatureFolders(
  actorId: string,
  rawInput: unknown,
): Promise<{ workspaceId: string; folders: FolderTreeNode[] }> {
  const input = parseOrBadRequest(McpListFeatureFoldersInputSchema, rawInput);
  await requirePlannerMember(input.workspaceId, actorId);
  const folders = await folderService.getFolderTree(input.workspaceId, false);
  return { workspaceId: input.workspaceId, folders };
}

export async function getPlannerFeatureSpec(
  actorId: string,
  rawInput: unknown,
): Promise<FeatureSpec> {
  const input = parseOrBadRequest(McpGetFeatureSpecInputSchema, rawInput);
  await requirePlannerMember(input.workspaceId, actorId);
  return featureSpecService.getById(input.workspaceId, input.specId, actorId);
}

/**
 * Validates and summarizes a groomed Feature payload without writing domain rows (`P2`, AC-2.1).
 * Reuses `evaluateGroomedFeatureDraft` and `capacityService.previewAssignmentConflict` (AUTH-011).
 */
export async function previewGroomedFeature(
  actorId: string,
  rawInput: unknown,
): Promise<McpGroomedFeaturePreviewResult> {
  const input = parseOrBadRequest(McpGroomedFeaturePreviewInputSchema, rawInput);
  await requirePlannerMember(input.workspaceId, actorId);

  const workspace = await WorkspaceModel.findByPk(input.workspaceId, {
    attributes: ['id', 'name', 'archivedAt'],
  });
  if (!workspace) throw new Error('NOT_FOUND: Workspace not found.');

  const evaluated = evaluateGroomedFeatureDraft(input);
  const validationErrors: GroomingValidationIssue[] = [...evaluated.validationErrors];

  const workspaceArchived = Boolean(workspace.archivedAt);
  if (workspaceArchived) {
    validationErrors.push({
      path: 'workspaceId',
      message: 'This Workspace is archived and read-only. Restore it before publishing.',
    });
  }

  let folderSummary: McpGroomedFeaturePreviewResult['summary']['folder'] = null;
  if (input.folderId) {
    const folder = await WorkFolderModel.findOne({
      where: { id: input.folderId, workspaceId: input.workspaceId },
      attributes: ['id', 'name', 'archivedAt'],
    });
    if (!folder) {
      folderSummary = { id: input.folderId, name: '', valid: false, archived: false };
      validationErrors.push({
        path: 'folderId',
        message: 'Folder not found in this Workspace.',
      });
    } else if (folder.archivedAt) {
      folderSummary = { id: folder.id, name: folder.name, valid: false, archived: true };
      validationErrors.push({ path: 'folderId', message: 'Target folder is archived.' });
    } else {
      folderSummary = { id: folder.id, name: folder.name, valid: true, archived: false };
    }
  }

  const subtasks = evaluated.tasks.subtasks ?? [];
  const candidateAssigneeIds = [
    ...new Set(
      subtasks
        .filter((row) => row.assignmentMode === 'assigned' && Boolean(row.assigneeId))
        .map((row) => row.assigneeId!),
    ),
  ];

  const activeAssignees = candidateAssigneeIds.length
    ? await WorkspaceMemberModel.findAll({
        where: { workspaceId: input.workspaceId, userId: { [Op.in]: candidateAssigneeIds } },
        attributes: ['userId', 'role'],
      })
    : [];
  const memberRoleByUserId = new Map(activeAssignees.map((m) => [m.userId, m.role]));

  const conflictCache = new Map<string, AssignmentConflictPreviewResponse>();
  const assignmentConflicts: GroomingSubtaskConflict[] = [];
  const invalidPaths = new Set(validationErrors.map((issue) => issue.path));

  for (const [index, subtask] of subtasks.entries()) {
    if (subtask.assignmentMode !== 'assigned' || !subtask.assigneeId) continue;
    const base = `tasks.subtasks[${index}]`;
    const memberRole = memberRoleByUserId.get(subtask.assigneeId);
    if (!memberRole) {
      validationErrors.push({
        path: `${base}.assigneeId`,
        message: 'Assignee is not an active member of this Workspace.',
      });
      continue;
    }
    if (memberRole === 'support') {
      validationErrors.push({
        path: `${base}.assigneeId`,
        message: 'Support members cannot be assigned Feature subtasks.',
      });
      continue;
    }

    const hasScheduleError =
      invalidPaths.has(`${base}.startDate`) || invalidPaths.has(`${base}.dueDate`);
    if (!subtask.startDate || !subtask.dueDate || hasScheduleError) continue;
    if (subtask.startDate > subtask.dueDate) continue;

    const cacheKey = `${subtask.assigneeId}:${subtask.startDate}:${subtask.dueDate}`;
    let preview = conflictCache.get(cacheKey);
    if (!preview) {
      preview = await capacityService.previewAssignmentConflict(input.workspaceId, actorId, {
        workspaceId: input.workspaceId,
        assigneeId: subtask.assigneeId,
        startDate: subtask.startDate,
        dueDate: subtask.dueDate,
      });
      conflictCache.set(cacheKey, preview);
    }

    assignmentConflicts.push({
      subtaskKey: subtask.key,
      subtaskTitle: subtask.title ?? null,
      assigneeId: subtask.assigneeId,
      preview,
    });
  }

  const valid = evaluated.missingFields.length === 0 && validationErrors.length === 0;
  const folderReady = !folderSummary || (folderSummary.valid && !folderSummary.archived);
  const readyToPublish = valid && !workspaceArchived && folderReady;

  return McpGroomedFeaturePreviewResultSchema.parse({
    readOnly: true,
    valid,
    readyToPublish,
    missingFields: evaluated.missingFields,
    validationErrors,
    completeness: evaluated.completeness,
    summary: {
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      workspaceArchived,
      folder: folderSummary,
      title: evaluated.plan.title?.trim() || null,
      startDate: evaluated.validPlanSchedule?.startDate ?? null,
      dueDate: evaluated.validPlanSchedule?.dueDate ?? null,
      ...evaluated.counts,
    },
    assignmentConflicts,
  });
}

export async function publishGroomedFeature(
  actorId: string,
  rawInput: unknown,
  options: { clientId?: string; beforeCommit?: () => Promise<void> | void } = {},
): Promise<McpPublishFeatureResult> {
  const input = parseOrBadRequest(McpPublishFeatureInputSchema, rawInput);
  await requirePlannerMember(input.workspaceId, actorId);

  const applied = await featureSpecService.publishFromGroomed(
    actorId,
    input,
    { type: 'agent', id: actorId, via: 'mcp' },
    options,
  );
  const featurePath = `/work/features/${applied.task.id}`;
  const featureUrl = new URL(featurePath, env.APP_URL).href;

  return McpPublishFeatureResultSchema.parse({
    ...applied,
    idempotencyKey: input.idempotencyKey,
    featurePath,
    featureUrl,
  });
}

/**
 * QLICKHUB-PRODUCT-MCP P6 (`AC-5.1`, `K9 = a`, `AUTH-011`): finds active Workspace members whose role
 * and specialty match the target deliveryArea, annotated with date overlaps and unscheduled load
 * without exposing weekly points, capacity percentages, or time-off data.
 */
export async function findAvailableAssignees(
  actorId: string,
  rawInput: unknown,
): Promise<McpFindAvailableAssigneesResult> {
  const input = parseOrBadRequest(McpFindAvailableAssigneesInputSchema, rawInput);
  await requirePlannerMember(input.workspaceId, actorId);

  const hasWindow = Boolean(input.startDate && input.dueDate);
  const scope = input.includeCrossWorkspaceConflicts ? 'all' : 'workspace';
  const timeline = await capacityService.getTeamCapacityTimeline(input.workspaceId, actorId, {
    workspaceId: input.workspaceId,
    role: input.deliveryArea === 'qa' ? 'qa' : 'dev',
    ...(hasWindow ? { startDate: input.startDate, endDate: input.dueDate } : {}),
    scope,
  });

  const candidates = timeline.members
    .filter((member) =>
      memberSupportsDeliveryArea(member.role, member.specialties ?? [], input.deliveryArea),
    )
    .map((member) => {
      const specialties = member.specialties ?? [];
      const hasUnclassifiedSpecialty = member.role === 'dev' && specialties.length === 0;
      const conflicts: AssignmentConflictItem[] = hasWindow
        ? member.scheduledSubtasks
            .filter((item): item is typeof item & { startDate: string; dueDate: string } =>
              Boolean(item.startDate && item.dueDate),
            )
            .map((item) =>
              item.isRedacted
                ? {
                    startDate: item.startDate,
                    dueDate: item.dueDate,
                    isRedacted: true,
                    isCurrentWorkspace: false,
                  }
                : {
                    id: item.id,
                    workspaceId: item.workspaceId,
                    title: item.title,
                    deliveryArea: item.deliveryArea ?? undefined,
                    status: item.status,
                    startDate: item.startDate,
                    dueDate: item.dueDate,
                    isRedacted: false,
                    isCurrentWorkspace: item.isCurrentWorkspace,
                  },
            )
        : [];
      const unscheduledActiveCount = member.unscheduledSubtasks.length;
      const outsideWindowSubtaskCount = hasWindow
        ? member.outsideWindowSubtaskCount
        : member.scheduledSubtasks.length + member.outsideWindowSubtaskCount;

      const noteParts: string[] = [];
      if (!hasWindow) {
        noteParts.push(
          'Cocok untuk area ini; sertakan startDate dan dueDate untuk mendeteksi bentrok jadwal.',
        );
      } else if (conflicts.length === 0) {
        noteParts.push('Tidak ada bentrokan jadwal pada periode ini.');
      } else {
        noteParts.push(`Terdapat ${conflicts.length} jadwal bentrok pada periode ini.`);
      }
      if (unscheduledActiveCount > 0) {
        noteParts.push(`${unscheduledActiveCount} beban aktif tanpa jadwal.`);
      }
      if (hasUnclassifiedSpecialty) {
        noteParts.push('Developer belum memiliki spesialisasi tercatat.');
      }

      return {
        userId: member.userId,
        name: member.name,
        email: member.email,
        role: (member.role === 'qa' ? 'qa' : 'dev') as 'dev' | 'qa',
        specialties,
        hasUnclassifiedSpecialty,
        hasConflict: conflicts.length > 0,
        conflictCount: conflicts.length,
        conflicts,
        unscheduledActiveCount,
        outsideWindowSubtaskCount,
        advisoryNote: noteParts.join(' '),
      };
    })
    .sort(
      (a, b) =>
        a.conflictCount - b.conflictCount ||
        Number(a.hasUnclassifiedSpecialty) - Number(b.hasUnclassifiedSpecialty) ||
        a.unscheduledActiveCount - b.unscheduledActiveCount ||
        a.name.localeCompare(b.name) ||
        a.userId.localeCompare(b.userId),
    );

  return McpFindAvailableAssigneesResultSchema.parse({
    readOnly: true,
    workspaceId: input.workspaceId,
    deliveryArea: input.deliveryArea,
    startDate: input.startDate ?? null,
    dueDate: input.dueDate ?? null,
    scope,
    totalCandidates: candidates.length,
    candidates,
  });
}

/**
 * QLICKHUB-PRODUCT-MCP P6 (`AC-5.2`, `FLOW-007`, `AUTH-011`): mirrors `POST /capacity/assignment-preview`
 * after verifying the candidate assignee is an active non-support member of the target Workspace.
 */
export async function checkAssignmentConflict(
  actorId: string,
  rawInput: unknown,
): Promise<McpCheckAssignmentConflictResult> {
  const input = parseOrBadRequest(McpCheckAssignmentConflictInputSchema, rawInput);
  await requirePlannerMember(input.workspaceId, actorId);

  const targetMember = await WorkspaceMemberModel.findOne({
    where: { workspaceId: input.workspaceId, userId: input.assigneeId },
    attributes: ['userId', 'role'],
  });
  if (!targetMember) {
    throw new Error('BAD_REQUEST: assigneeId is not an active member of this Workspace.');
  }
  if (targetMember.role === 'support') {
    throw new Error('BAD_REQUEST: Support members cannot be assigned Feature subtasks.');
  }

  const preview = await capacityService.previewAssignmentConflict(input.workspaceId, actorId, {
    workspaceId: input.workspaceId,
    assigneeId: input.assigneeId,
    startDate: input.startDate,
    dueDate: input.dueDate,
    ...(input.excludeSubtaskId ? { excludeSubtaskId: input.excludeSubtaskId } : {}),
  });

  return McpCheckAssignmentConflictResultSchema.parse({
    readOnly: true,
    workspaceId: input.workspaceId,
    advisoryOnly: true,
    ...preview,
  });
}
