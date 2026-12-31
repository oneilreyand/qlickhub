import {
  lockFeatureSchedule,
  assertSubtasksWithinFeatureSchedule,
  attachFeatureScheduleConstraints,
} from './taskFeatureSchedule.js';
/**
 * Task Lifecycle Implementation
 *
 * Internal module: mutation operations for the Task domain.
 * Called exclusively by the TaskService façade — do not import directly
 * from outside the tasks module.
 *
 * Covered concepts:
 * - Actor and assignee membership validation helpers
 * - Delivery-area vs role/specialty validation
 * - Folder propagation on task move
 * - Task and subtask creation (policy, folder, specialty, audit, FCM)
 * - Task update (field mutations, state machine, parent reopening, FCM)
 * - Task move (folder propagation)
 * - Task completion (delegates to update)
 * - Audit activity creation (also used by taskDeletion)
 */

import { Op, Transaction } from 'sequelize';
import { sequelize } from '../../../db/sequelize.js';
import {
  TaskModel,
  TaskActivityModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  UserModel,
  RequirementModel,
  TaskRequirementModel,
} from '../../../db/models/index.js';
import { ensureAutoBaseline } from '../../featureReadiness/featureReadinessService.js';
import {
  assertCanCreateTask,
  assertCanMutateTask,
  assertCanMoveTask,
} from '../../../policies/taskPolicy.js';
import { isPlanner } from '../../../policies/shared.js';
import { fcmService } from '../../../services/fcmService.js';
import {
  CreateTaskInput,
  UpdateTaskInput,
  MoveTaskInput,
  CompleteTaskInput,
  Task,
  WorkspaceRole,
  DeveloperSpecialty,
  getTaskScheduleValidationIssue,
  type TaskAssignmentMode,
  developerSupportsDeliveryArea,
} from '@qlick/contracts';
import { hasActiveTaskCreationPermission } from '../../workspaces/internal/workspacePermissions.js';
import { formatTask } from './taskQuery.js';
import { holdsQaSubtask } from './qaFeatureScope.js';
import { assertQaCompletionGate } from '../../releaseDecisions/qaEvidenceCompletionGate.js';

// ---------------------------------------------------------------------------
// Shared audit helper (also exported for taskDeletion)
// ---------------------------------------------------------------------------

export async function logActivity(
  workspaceId: string,
  taskId: string,
  actorId: string | null,
  action: string,
  metadataJson: Record<string, unknown> | null,
  transaction: Transaction,
): Promise<TaskActivityModel> {
  return await TaskActivityModel.create(
    {
      workspaceId,
      taskId,
      actorId: actorId || null,
      action,
      metadataJson,
    },
    { transaction },
  );
}

// ---------------------------------------------------------------------------
// Membership / access helpers
// ---------------------------------------------------------------------------

export async function getActorMembership(
  workspaceId: string,
  actorId: string,
  transaction: Transaction,
): Promise<WorkspaceMemberModel> {
  const membership = await WorkspaceMemberModel.findOne({
    where: { workspaceId, userId: actorId },
    transaction,
  });

  if (!membership) {
    throw new Error('FORBIDDEN: You are not a member of this workspace.');
  }

  return membership;
}

export async function assertAssigneeBelongsToWorkspace(
  workspaceId: string,
  assigneeId: string | null | undefined,
  transaction: Transaction,
): Promise<void> {
  if (!assigneeId) return;

  const membership = await WorkspaceMemberModel.findOne({
    where: { workspaceId, userId: assigneeId },
    transaction,
  });

  if (!membership) {
    throw new Error('BAD_REQUEST: Assignee must be a member of this workspace.');
  }
  if (membership.role === 'support') {
    throw new Error('BAD_REQUEST: Support members cannot be assigned to Tasks (ADR-049).');
  }
}

/** Finished work keeps the person who did it, on the ordinary update and on release/reassign. */
export function assertAssignmentOpen(task: TaskModel): void {
  if (task.status === 'done' || task.status === 'canceled') {
    throw new Error('CONFLICT: Completed or canceled subtasks cannot change assignment.');
  }
}

export async function assertRoleMatchesDeliveryArea(
  workspaceId: string,
  assigneeId: string | null | undefined,
  deliveryArea: string | null | undefined,
  allowRoleMismatch: boolean | undefined,
  roleMismatchReason: string | undefined,
  actorRole: WorkspaceRole,
  transaction: Transaction,
): Promise<{
  isMismatch: boolean;
  assigneeRole?: string;
  assigneeSpecialties?: DeveloperSpecialty[];
}> {
  if (!assigneeId || !deliveryArea) return { isMismatch: false };

  const membership = await WorkspaceMemberModel.findOne({
    where: { workspaceId, userId: assigneeId },
    include: [{ model: WorkspaceMemberSpecialtyModel, as: 'specialties', required: false }],
    transaction,
  });

  if (!membership)
    throw new Error('BAD_REQUEST: Assigned user is not an active member of this Workspace.');

  const targetRole = membership.role;
  const specialties = (membership.specialties || []).map((row) => row.specialty);
  const isPlannerRole = isPlanner(targetRole);
  const isDevArea =
    deliveryArea === 'frontend' ||
    deliveryArea === 'backend' ||
    deliveryArea === 'mobile' ||
    deliveryArea === 'fullstack';
  const isQa = deliveryArea === 'qa';

  // FLOW-014: only a QA member can run a QA Subtask (AUTH-009), so no override can help here.
  if (isQa && targetRole !== 'qa') {
    throw new Error('BAD_REQUEST: A QA Subtask can only be assigned to a QA member.');
  }

  let isMismatch = false;
  if (isDevArea && !isPlannerRole) {
    // Existing Developer memberships predate specialty persistence. Keep them
    // assignable during migration, while every newly classified Developer is
    // strictly matched to their configured delivery areas.
    isMismatch =
      targetRole !== 'dev' ||
      (specialties.length > 0 && !developerSupportsDeliveryArea(specialties, deliveryArea));
  }

  if (isMismatch && !allowRoleMismatch) {
    throw new Error(
      `BAD_REQUEST: Assigned member role/specialties do not match subtask delivery area "${deliveryArea}".`,
    );
  }

  if (isMismatch && allowRoleMismatch && actorRole !== 'owner') {
    throw new Error(
      'FORBIDDEN: Only the Workspace Owner may override a delivery-area assignment mismatch.',
    );
  }

  if (isMismatch && allowRoleMismatch && !roleMismatchReason?.trim()) {
    throw new Error('BAD_REQUEST: A role mismatch override reason is required.');
  }

  return { isMismatch, assigneeRole: targetRole, assigneeSpecialties: specialties };
}

// ---------------------------------------------------------------------------
// Folder propagation helper
// ---------------------------------------------------------------------------

async function moveDirectSubtasksToFolder(
  workspaceId: string,
  parentTaskId: string,
  targetFolderId: string | null,
  actorId: string,
  transaction: Transaction,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<void> {
  const subtasks = await TaskModel.findAll({
    where: { workspaceId, parentTaskId },
    attributes: ['id', 'folderId'],
    transaction,
  });

  if (subtasks.length === 0) return;

  await TaskModel.update(
    { folderId: targetFolderId },
    { where: { workspaceId, parentTaskId }, transaction },
  );

  await Promise.all(
    subtasks.map((subtask) =>
      logActivity(
        workspaceId,
        subtask.id,
        actorId,
        'subtask.moved',
        {
          oldFolderId: subtask.folderId,
          newFolderId: targetFolderId,
          parentTaskId,
          ...(options?.auditMetadata ?? {}),
        },
        transaction,
      ),
    ),
  );
}

export async function persistTaskAssignmentNotification(params: {
  assigneeId: string;
  actorId: string;
  taskTitle: string;
  taskId: string;
  workspaceId: string;
}): Promise<void> {
  try {
    const actorUser = await UserModel.findByPk(params.actorId);
    const actorName = actorUser?.name || actorUser?.email || 'Workspace Member';
    await fcmService.sendTaskAssignmentNotification({
      assigneeId: params.assigneeId,
      assignerName: actorName,
      assignerId: params.actorId,
      taskTitle: params.taskTitle,
      taskId: params.taskId,
      workspaceId: params.workspaceId,
    });
  } catch (error) {
    console.warn(
      'Failed to persist task assignment notification:',
      error instanceof Error ? error.message : error,
    );
  }
}

// ---------------------------------------------------------------------------
// Create task / subtask
// ---------------------------------------------------------------------------

/** Result of creating a Task inside a caller-owned transaction (P5a: Feature Spec creates its root Feature atomically). */
export interface CreatedTaskResult {
  formatted: Task;
  assigneeId: string | null;
  title: string;
  id: string;
}

export async function createTaskInTransaction(
  actorId: string,
  input: CreateTaskInput,
  transaction: Transaction,
  assignmentMode: TaskAssignmentMode = 'assigned',
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<CreatedTaskResult> {
  const {
    workspaceId,
    folderId,
    parentTaskId,
    deliveryArea,
    effort,
    title,
    description,
    status,
    priority,
    assigneeId,
    startDate,
    dueDate,
    requirementIds,
  } = input;
  const membership = await getActorMembership(workspaceId, actorId, transaction);

  let hasSpecialPermission = false;
  if (!parentTaskId && !isPlanner(membership.role)) {
    hasSpecialPermission = await hasActiveTaskCreationPermission(workspaceId, actorId, transaction);
  }

  assertCanCreateTask(membership.role, actorId, assigneeId, parentTaskId, hasSpecialPermission);

  // FLOW-014: review and completion are reached by working, never by creating.
  if (parentTaskId && status && ['in_review', 'changes_requested', 'done'].includes(status)) {
    throw new Error('BAD_REQUEST: A new Subtask starts before review, not in review or done.');
  }

  let targetFolderId = folderId || null;

  // Parent tasks have no individual assignee (unassigned feature container owned by reporter/PO)
  // Subtasks hold the designated execution assignee (FE / BE / QA)
  const resolvedAssigneeId = parentTaskId ? assigneeId || null : null;
  if (assignmentMode === 'open' && (!parentTaskId || resolvedAssigneeId)) {
    throw new Error('BAD_REQUEST: Open assignment requires an unassigned subtask.');
  }

  let parentTaskRecord: TaskModel | null = null;
  if (parentTaskId) {
    parentTaskRecord = await TaskModel.findOne({
      where: { id: parentTaskId, workspaceId },
      transaction,
    });

    if (!parentTaskRecord) {
      throw new Error('NOT_FOUND: Parent task not found in this workspace.');
    }

    if (parentTaskRecord.parentTaskId) {
      throw new Error('BAD_REQUEST: Cannot create subtask under another subtask.');
    }

    parentTaskRecord = await lockFeatureSchedule(workspaceId, parentTaskId, transaction);

    targetFolderId = parentTaskRecord.folderId;
  }

  if (targetFolderId) {
    const folder = await WorkFolderModel.findOne({
      where: { id: targetFolderId, workspaceId },
      transaction,
    });

    if (!folder) {
      throw new Error('NOT_FOUND: Folder not found in this workspace.');
    }

    if (folder.archivedAt !== null) {
      throw new Error('BAD_REQUEST: Cannot create task in an archived folder.');
    }
  }

  await assertAssigneeBelongsToWorkspace(workspaceId, resolvedAssigneeId, transaction);

  // Validate delivery area vs assignee role
  const roleCheck = await assertRoleMatchesDeliveryArea(
    workspaceId,
    resolvedAssigneeId,
    deliveryArea,
    input.allowRoleMismatch,
    input.roleMismatchReason,
    membership.role,
    transaction,
  );

  const completedAt = status === 'done' ? new Date() : null;

  let selectedRequirements: RequirementModel[] = [];
  if (requirementIds && requirementIds.length > 0) {
    if (!parentTaskId) {
      throw new Error('BAD_REQUEST: Requirement selection is allowed only for Subtasks.');
    }

    selectedRequirements = await RequirementModel.findAll({
      where: {
        workspaceId,
        id: { [Op.in]: requirementIds },
        status: 'active',
      },
      transaction,
    });

    if (selectedRequirements.length !== requirementIds.length) {
      throw new Error(
        'BAD_REQUEST: Every selected Requirement must be active and belong to this Workspace.',
      );
    }

    const parentRequirementLinkCount = await TaskRequirementModel.count({
      where: {
        workspaceId,
        taskId: parentTaskId,
        requirementId: { [Op.in]: requirementIds },
      },
      transaction,
    });

    if (parentRequirementLinkCount !== requirementIds.length) {
      throw new Error(
        'BAD_REQUEST: Every selected Requirement must already be linked to the parent Feature.',
      );
    }
  }

  const scheduleIssue = getTaskScheduleValidationIssue(startDate, dueDate);
  if (scheduleIssue) {
    throw new Error(`BAD_REQUEST: ${scheduleIssue.message}`);
  }

  if (parentTaskRecord) {
    await assertSubtasksWithinFeatureSchedule(
      workspaceId,
      parentTaskRecord,
      parentTaskRecord,
      transaction,
      { startDate, dueDate, status: status || 'todo' },
    );
  }

  const task = await TaskModel.create(
    {
      workspaceId,
      folderId: targetFolderId,
      parentTaskId: parentTaskId || null,
      deliveryArea: deliveryArea || null,
      effort: parentTaskId ? effort || null : null,
      title,
      description: description || null,
      status: status || 'todo',
      priority: priority || 'medium',
      assigneeId: resolvedAssigneeId || null,
      assignmentMode,
      reporterId: actorId,
      startDate: startDate || null,
      dueDate: dueDate || null,
      completedAt,
    },
    { transaction },
  );

  if (selectedRequirements.length > 0) {
    await TaskRequirementModel.bulkCreate(
      selectedRequirements.map((requirement) => ({
        workspaceId,
        taskId: task.id,
        requirementId: requirement.id,
        linkedBy: actorId,
      })),
      { transaction },
    );

    await Promise.all(
      selectedRequirements.map((requirement) =>
        logActivity(
          workspaceId,
          task.id,
          actorId,
          'requirement_linked',
          {
            requirementId: requirement.id,
            code: requirement.code,
            title: requirement.title,
            url: requirement.url || null,
            ...(options?.auditMetadata ?? {}),
          },
          transaction,
        ),
      ),
    );

    const featureTaskId = task.parentTaskId || task.id;
    await ensureAutoBaseline(workspaceId, featureTaskId, actorId, { transaction });
  }

  // If parent task is already done, adding an incomplete subtask reopens the parent task
  if (
    parentTaskRecord &&
    parentTaskRecord.status === 'done' &&
    status !== 'done' &&
    status !== 'canceled'
  ) {
    parentTaskRecord.status = 'in_progress';
    parentTaskRecord.completedAt = null;
    await parentTaskRecord.save({ transaction });
    await logActivity(
      workspaceId,
      parentTaskRecord.id,
      actorId,
      'task.reopened',
      { reason: `Incomplete subtask "${title}" added`, ...(options?.auditMetadata ?? {}) },
      transaction,
    );
  }

  // Record Activity audit event
  const action = parentTaskId ? 'subtask.created' : 'task.created';
  await logActivity(
    workspaceId,
    task.id,
    actorId,
    action,
    {
      title,
      deliveryArea: deliveryArea || null,
      parentTaskId: parentTaskId || null,
      folderId: targetFolderId,
      status: status || 'todo',
      priority: priority || 'medium',
      assigneeId: assigneeId || null,
      assignmentMode,
      ...(roleCheck.isMismatch
        ? {
            roleMismatchOverride: true,
            roleMismatchReason: input.roleMismatchReason,
            assigneeRole: roleCheck.assigneeRole,
            assigneeSpecialties: roleCheck.assigneeSpecialties,
            deliveryArea,
          }
        : {}),
      ...(options?.auditMetadata ?? {}),
    },
    transaction,
  );

  return {
    formatted: (
      await attachFeatureScheduleConstraints(workspaceId, [formatTask(task)], transaction)
    )[0],
    assigneeId: task.assigneeId,
    title: task.title,
    id: task.id,
  };
}

export async function createTaskImpl(
  actorId: string,
  input: CreateTaskInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<Task> {
  const createdResult = await sequelize.transaction((transaction) =>
    createTaskInTransaction(actorId, input, transaction, 'assigned', options),
  );

  // Trigger 1: User di-assign task on creation
  if (createdResult.assigneeId && createdResult.assigneeId !== actorId) {
    await persistTaskAssignmentNotification({
      assigneeId: createdResult.assigneeId,
      actorId,
      taskTitle: createdResult.title,
      taskId: createdResult.id,
      workspaceId: input.workspaceId,
    });
  }

  return createdResult.formatted;
}

// ---------------------------------------------------------------------------
// Update task
// ---------------------------------------------------------------------------

type TaskUpdateResult = Awaited<ReturnType<typeof updateTaskInTransaction>>;

export async function updateTaskImpl(
  actorId: string,
  workspaceId: string,
  taskId: string,
  input: UpdateTaskInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<Task> {
  const updatedResult = await sequelize.transaction((transaction) =>
    updateTaskInTransaction(actorId, workspaceId, taskId, input, transaction, options),
  );
  await notifyTaskUpdated(actorId, workspaceId, updatedResult);
  return updatedResult.formatted;
}

/**
 * E2E-SDLC-FLOW P7 (AC-15): QA approves the Developer subtasks it tested and completes its QA
 * subtask in one transaction. Every step uses the same rules as a single update (QA reviewer
 * transition, QA completion gate), so a failing step rolls back the approvals as well.
 */
export async function completeQaReviewImpl(
  actorId: string,
  workspaceId: string,
  qaSubtaskId: string,
  approveSubtaskIds: string[],
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<{ qaSubtask: Task; approvedSubtasks: Task[] }> {
  const results = await sequelize.transaction(async (transaction) => {
    const qaSubtask = await TaskModel.findOne({
      where: { id: qaSubtaskId, workspaceId },
      transaction,
    });
    if (!qaSubtask || !qaSubtask.parentTaskId || qaSubtask.deliveryArea !== 'qa') {
      throw new Error('NOT_FOUND: QA subtask not found in this workspace.');
    }
    if (qaSubtask.assigneeId !== actorId) {
      throw new Error('FORBIDDEN: Only the QA assigned to this subtask can complete it.');
    }
    const uniqueIds = [...new Set(approveSubtaskIds)];
    const approved: TaskUpdateResult[] = [];
    for (const subtaskId of uniqueIds) {
      const developerSubtask = await TaskModel.findOne({
        where: { id: subtaskId, workspaceId, parentTaskId: qaSubtask.parentTaskId },
        transaction,
      });
      if (
        !developerSubtask ||
        developerSubtask.deliveryArea === 'qa' ||
        developerSubtask.status !== 'in_review'
      ) {
        throw new Error(
          'CONFLICT: Only Developer subtasks of this Feature that are in review can be approved.',
        );
      }
      approved.push(
        await updateTaskInTransaction(
          actorId,
          workspaceId,
          subtaskId,
          { status: 'done' },
          transaction,
          options,
        ),
      );
    }
    const completed = await updateTaskInTransaction(
      actorId,
      workspaceId,
      qaSubtaskId,
      { status: 'done' },
      transaction,
      options,
    );
    return { approved, completed };
  });
  for (const result of [...results.approved, results.completed]) {
    await notifyTaskUpdated(actorId, workspaceId, result);
  }
  return {
    qaSubtask: results.completed.formatted,
    approvedSubtasks: results.approved.map((result) => result.formatted),
  };
}

async function updateTaskInTransaction(
  actorId: string,
  workspaceId: string,
  taskId: string,
  input: UpdateTaskInput,
  transaction: Transaction,
  options?: { auditMetadata?: Record<string, unknown> },
) {
  let task = await TaskModel.findOne({
    where: { id: taskId, workspaceId },
    transaction,
  });

  if (!task) {
    throw new Error('NOT_FOUND: Task not found in this workspace.');
  }

  const membership = await getActorMembership(workspaceId, actorId, transaction);
  const actorIsFeatureQa =
    membership.role === 'qa' &&
    task.parentTaskId !== null &&
    (await holdsQaSubtask(workspaceId, [task.parentTaskId], actorId, transaction));
  assertCanMutateTask(
    membership.role,
    actorId,
    {
      parentTaskId: task.parentTaskId,
      assigneeId: task.assigneeId,
      status: task.status,
      deliveryArea: task.deliveryArea,
      actorIsFeatureQa,
    },
    input,
  );

  const root = await lockFeatureSchedule(workspaceId, task.parentTaskId || task.id, transaction);
  if (task.parentTaskId) {
    task = await TaskModel.findOne({
      where: { id: taskId, workspaceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!task) throw new Error('NOT_FOUND: Task not found in this workspace.');
  } else task = root;
  // Recheck permissions against the fresh row after waiting for concurrent writers.
  assertCanMutateTask(
    membership.role,
    actorId,
    {
      parentTaskId: task.parentTaskId,
      assigneeId: task.assigneeId,
      status: task.status,
      deliveryArea: task.deliveryArea,
      actorIsFeatureQa,
    },
    input,
  );
  const scheduleChanged =
    (input.startDate !== undefined && input.startDate !== task.startDate) ||
    (input.dueDate !== undefined && input.dueDate !== task.dueDate);
  const reopens =
    (task.status === 'done' || task.status === 'canceled') &&
    input.status !== undefined &&
    input.status !== 'done' &&
    input.status !== 'canceled';

  if (input.parentTaskId !== undefined && input.parentTaskId !== task.parentTaskId) {
    throw new Error('BAD_REQUEST: A task parent cannot be changed after creation.');
  }

  if (!task.parentTaskId && input.deliveryArea !== undefined) {
    throw new Error('BAD_REQUEST: Delivery area is allowed only for subtasks.');
  }

  if (task.parentTaskId && input.deliveryArea === null) {
    throw new Error('BAD_REQUEST: Delivery area is required for subtasks.');
  }

  if (!task.parentTaskId && input.effort) {
    throw new Error('BAD_REQUEST: Effort is allowed only for subtasks.');
  }

  const changes: Record<string, { old: unknown; new: unknown }> = {};
  let requiresSubtaskFolderMove = false;

  if (input.folderId !== undefined && input.folderId !== task.folderId) {
    if (task.parentTaskId) {
      throw new Error(
        'BAD_REQUEST: Subtask folder cannot be modified directly; move the parent task instead.',
      );
    }

    if (input.folderId !== null) {
      const folder = await WorkFolderModel.findOne({
        where: { id: input.folderId, workspaceId },
        transaction,
      });

      if (!folder) {
        throw new Error('NOT_FOUND: Target folder not found in this workspace.');
      }

      if (folder.archivedAt !== null) {
        throw new Error('BAD_REQUEST: Cannot move task into an archived folder.');
      }
    }
    changes['folderId'] = { old: task.folderId, new: input.folderId };
    task.folderId = input.folderId;
    requiresSubtaskFolderMove = true;
  }

  if (input.title !== undefined && input.title !== task.title) {
    changes['title'] = { old: task.title, new: input.title };
    task.title = input.title;
  }

  if (input.description !== undefined && input.description !== task.description) {
    changes['description'] = { old: task.description, new: input.description };
    task.description = input.description;
  }

  if (input.deliveryArea !== undefined && input.deliveryArea !== task.deliveryArea) {
    changes['deliveryArea'] = { old: task.deliveryArea, new: input.deliveryArea };
    task.deliveryArea = input.deliveryArea;
  }

  if (input.priority !== undefined && input.priority !== task.priority) {
    changes['priority'] = { old: task.priority, new: input.priority };
    task.priority = input.priority;
  }

  if (input.effort !== undefined && input.effort !== task.effort) {
    changes['effort'] = { old: task.effort, new: input.effort };
    task.effort = input.effort;
  }

  let roleCheckResult: {
    isMismatch: boolean;
    assigneeRole?: string;
    assigneeSpecialties?: DeveloperSpecialty[];
  } = { isMismatch: false };
  if (!task.parentTaskId) {
    if (task.assigneeId !== null) {
      task.assigneeId = null;
    }
  } else if (
    (input.assigneeId !== undefined && input.assigneeId !== task.assigneeId) ||
    (input.deliveryArea !== undefined && input.deliveryArea !== changes['deliveryArea']?.old)
  ) {
    // FLOW-014: the record of who did finished work changes only after the work is reopened.
    if (input.assigneeId !== undefined && input.assigneeId !== task.assigneeId) {
      assertAssignmentOpen(task);
    }
    const nextAssigneeId = input.assigneeId !== undefined ? input.assigneeId : task.assigneeId;
    await assertAssigneeBelongsToWorkspace(workspaceId, nextAssigneeId, transaction);
    roleCheckResult = await assertRoleMatchesDeliveryArea(
      workspaceId,
      nextAssigneeId,
      task.deliveryArea,
      input.allowRoleMismatch,
      input.roleMismatchReason,
      membership.role,
      transaction,
    );
    if (input.assigneeId !== undefined && input.assigneeId !== task.assigneeId) {
      changes['assigneeId'] = { old: task.assigneeId, new: input.assigneeId };
      task.assigneeId = input.assigneeId;
      // ADR-038: a Planner naming an assignee on an open subtask assigns it; the open queue
      // never holds a named assignee (tasks_open_subtask_unassigned).
      if (input.assigneeId && task.assignmentMode === 'open') {
        changes['assignmentMode'] = { old: 'open', new: 'assigned' };
        task.assignmentMode = 'assigned';
      }
    }
  }

  if (input.startDate !== undefined && input.startDate !== task.startDate) {
    changes['startDate'] = { old: task.startDate, new: input.startDate };
    task.startDate = input.startDate;
  }

  if (input.dueDate !== undefined && input.dueDate !== task.dueDate) {
    changes['dueDate'] = { old: task.dueDate, new: input.dueDate };
    task.dueDate = input.dueDate;
  }

  if (input.reviewNotes !== undefined && input.reviewNotes !== task.reviewNotes) {
    changes['reviewNotes'] = { old: task.reviewNotes, new: input.reviewNotes };
    task.reviewNotes = input.reviewNotes;
  }

  if (input.status !== undefined && input.status !== task.status) {
    // Strict Guard: A parent task cannot be marked done if any subtask is incomplete
    if (input.status === 'done' && !task.parentTaskId) {
      const incompleteSubtasks = await TaskModel.findAll({
        where: {
          workspaceId,
          parentTaskId: task.id,
          status: { [Op.notIn]: ['done', 'canceled'] },
        },
        attributes: ['id', 'title', 'deliveryArea', 'status'],
        transaction,
      });

      if (incompleteSubtasks.length > 0) {
        const incompleteList = incompleteSubtasks
          .map((st) => `"${st.title}" (${st.deliveryArea || 'subtask'}: ${st.status})`)
          .join(', ');
        throw new Error(
          `BAD_REQUEST: Cannot complete task while subtasks are incomplete. Please complete all subtasks first: ${incompleteList}`,
        );
      }
    }

    // Dependency Check: QA Subtask cannot be done until all sibling development subtasks are done
    if (input.status === 'done' && task.parentTaskId && task.deliveryArea === 'qa') {
      const incompleteDevelopment = await TaskModel.findAll({
        where: {
          workspaceId,
          parentTaskId: task.parentTaskId,
          deliveryArea: { [Op.in]: ['frontend', 'backend', 'mobile', 'fullstack'] },
          status: { [Op.notIn]: ['done', 'canceled'] },
        },
        attributes: ['id', 'title', 'deliveryArea', 'status'],
        transaction,
      });

      if (incompleteDevelopment.length > 0) {
        const incompleteList = incompleteDevelopment
          .map((st) => `"${st.title}" (${st.deliveryArea}: ${st.status})`)
          .join(', ');
        throw new Error(
          `BAD_REQUEST: Cannot mark QA subtask as Done until all development subtasks are completed: ${incompleteList}`,
        );
      }

      await assertQaCompletionGate(workspaceId, task.parentTaskId, task.id, actorId, transaction);
    }

    // Review notes validation on changes_requested
    if (input.status === 'changes_requested') {
      if (!input.reviewNotes && !task.reviewNotes) {
        throw new Error(
          'BAD_REQUEST: Review notes are required when requesting changes on a subtask.',
        );
      }
      task.reviewedBy = actorId;
      changes['reviewedBy'] = { old: task.reviewedBy, new: actorId };
    } else if (input.status === 'done' && task.parentTaskId) {
      if (task.deliveryArea === 'qa') {
        if (task.reviewedBy !== null) {
          changes['reviewedBy'] = { old: task.reviewedBy, new: null };
          task.reviewedBy = null;
        }
      } else {
        changes['reviewedBy'] = { old: task.reviewedBy, new: actorId };
        task.reviewedBy = actorId;
      }
    }

    changes['status'] = { old: task.status, new: input.status };
    task.status = input.status;
    if (input.status === 'done') {
      task.completedAt = new Date();
    } else {
      task.completedAt = null;
    }

    // If a subtask is reopened (status changed from done to an active status), reopen the parent task if it was marked done
    if (task.parentTaskId && input.status !== 'done' && input.status !== 'canceled') {
      const parentTask = await TaskModel.findOne({
        where: { id: task.parentTaskId, workspaceId },
        transaction,
      });
      if (parentTask && parentTask.status === 'done') {
        parentTask.status = 'in_progress';
        parentTask.completedAt = null;
        await parentTask.save({ transaction });
        await logActivity(
          workspaceId,
          parentTask.id,
          actorId,
          'task.reopened',
          {
            reason: `Subtask "${task.title}" status changed to ${input.status}`,
            ...(options?.auditMetadata ?? {}),
          },
          transaction,
        );
      }
    }
  }

  const scheduleIssue = getTaskScheduleValidationIssue(task.startDate, task.dueDate);
  if (scheduleIssue) {
    throw new Error(`BAD_REQUEST: ${scheduleIssue.message}`);
  }

  if (scheduleChanged || reopens) {
    await assertSubtasksWithinFeatureSchedule(
      workspaceId,
      root,
      task.parentTaskId ? root : task,
      transaction,
      task.parentTaskId ? task : undefined,
    );
  }

  await task.save({ transaction });

  if (requiresSubtaskFolderMove) {
    await moveDirectSubtasksToFolder(
      workspaceId,
      task.id,
      task.folderId,
      actorId,
      transaction,
      options,
    );
  }

  // Record Activity audit event for updates
  if (Object.keys(changes).length > 0) {
    const actionPrefix = task.parentTaskId ? 'subtask.' : 'task.';
    const primaryAction =
      Object.keys(changes).length === 1
        ? `${actionPrefix}${Object.keys(changes)[0]}_updated`
        : `${actionPrefix}updated`;
    await logActivity(
      workspaceId,
      task.id,
      actorId,
      primaryAction,
      {
        changes,
        ...(roleCheckResult.isMismatch
          ? {
              roleMismatchOverride: true,
              roleMismatchReason: input.roleMismatchReason,
              assigneeRole: roleCheckResult.assigneeRole,
              assigneeSpecialties: roleCheckResult.assigneeSpecialties,
              deliveryArea: task.deliveryArea,
            }
          : {}),
        ...(input.status === 'changes_requested' || input.reviewNotes
          ? { reviewNotes: input.reviewNotes || task.reviewNotes, reviewedBy: actorId }
          : {}),
        ...(options?.auditMetadata ?? {}),
      },
      transaction,
    );
  }

  return {
    formatted: (
      await attachFeatureScheduleConstraints(workspaceId, [formatTask(task)], transaction)
    )[0],
    changes,
    title: task.title,
    id: task.id,
    assigneeId: task.assigneeId,
    reporterId: task.reporterId,
    parentTaskId: task.parentTaskId,
    deliveryArea: task.deliveryArea,
  };
}

async function notifyTaskUpdated(
  actorId: string,
  workspaceId: string,
  updatedResult: TaskUpdateResult,
): Promise<void> {
  // Trigger 1: User di-assign task on update (new or changed assignee)
  if (
    updatedResult.changes.assigneeId &&
    updatedResult.assigneeId &&
    updatedResult.assigneeId !== actorId
  ) {
    await persistTaskAssignmentNotification({
      assigneeId: updatedResult.assigneeId,
      actorId,
      taskTitle: updatedResult.title,
      taskId: updatedResult.id,
      workspaceId,
    });
  }

  // Trigger 2: User update status task -> notify assignee & reporter
  if (updatedResult.changes.status) {
    const recipientIds: string[] = [];
    if (updatedResult.assigneeId && updatedResult.assigneeId !== actorId) {
      recipientIds.push(updatedResult.assigneeId);
    }
    if (
      updatedResult.reporterId &&
      updatedResult.reporterId !== actorId &&
      !recipientIds.includes(updatedResult.reporterId)
    ) {
      recipientIds.push(updatedResult.reporterId);
    }

    if (recipientIds.length > 0) {
      UserModel.findByPk(actorId)
        .then((actorUser) => {
          const actorName = actorUser?.name || actorUser?.email || 'Workspace Member';
          fcmService
            .sendTaskStatusUpdateNotification({
              recipientUserIds: recipientIds,
              updaterName: actorName,
              updaterId: actorId,
              taskTitle: updatedResult.title,
              taskId: updatedResult.id,
              workspaceId,
              oldStatus: String(updatedResult.changes.status.old),
              newStatus: String(updatedResult.changes.status.new),
            })
            .catch((err) => console.warn('Failed to dispatch FCM task status notification:', err));
        })
        .catch(() => {});
    }
  }

  // Trigger 3 (DEV-FLOW-QA-HANDOFF-NOTIFICATION, DF-3): a Developer subtask sent to QA
  // (`→ in_review`) notifies the QA assignees of the same Feature. Status notifications above only
  // reach the assignee and reporter, so QA otherwise learns of the handoff from the queue alone.
  if (
    updatedResult.changes.status &&
    String(updatedResult.changes.status.new) === 'in_review' &&
    updatedResult.parentTaskId &&
    updatedResult.deliveryArea !== 'qa'
  ) {
    try {
      await notifyQaOfDeveloperHandoff(actorId, workspaceId, {
        id: updatedResult.id,
        title: updatedResult.title,
        parentTaskId: updatedResult.parentTaskId,
      });
    } catch (err) {
      // A notification failure never undoes the status change that was already committed.
      console.warn('Failed to persist QA handoff notification:', err);
    }
  }
}

async function notifyQaOfDeveloperHandoff(
  actorId: string,
  workspaceId: string,
  subtask: { id: string; title: string; parentTaskId: string },
): Promise<void> {
  const qaSubtasks = await TaskModel.findAll({
    attributes: ['assigneeId'],
    where: {
      workspaceId,
      parentTaskId: subtask.parentTaskId,
      deliveryArea: 'qa',
      status: { [Op.ne]: 'canceled' },
      assigneeId: { [Op.ne]: null },
    },
  });
  const recipientIds = [
    ...new Set(
      qaSubtasks
        .map((qaSubtask) => qaSubtask.assigneeId)
        .filter((userId): userId is string => Boolean(userId) && userId !== actorId),
    ),
  ];
  if (recipientIds.length === 0) return;

  const actorUser = await UserModel.findByPk(actorId);
  const actorName = actorUser?.name || actorUser?.email || 'Developer';
  const { notificationService } = await import('../../notifications/notificationService.js');
  await notificationService.createBulkNotifications(
    recipientIds.map((userId) => ({
      userId,
      workspaceId,
      taskId: subtask.id,
      actorId,
      type: 'status_change' as const,
      title: 'Siap diuji QA',
      message: `${actorName} mengirim "${subtask.title}" ke QA untuk diuji.`,
    })),
  );
}

// ---------------------------------------------------------------------------
// Move task
// ---------------------------------------------------------------------------

export async function moveTaskImpl(
  actorId: string,
  workspaceId: string,
  taskId: string,
  input: MoveTaskInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<Task> {
  return await sequelize.transaction(async (transaction) => {
    const task = await TaskModel.findOne({
      where: { id: taskId, workspaceId },
      transaction,
    });

    if (!task) {
      throw new Error('NOT_FOUND: Task not found in this workspace.');
    }

    const membership = await getActorMembership(workspaceId, actorId, transaction);
    assertCanMoveTask(membership.role, Boolean(task.parentTaskId));

    if (input.targetFolderId !== null) {
      const folder = await WorkFolderModel.findOne({
        where: { id: input.targetFolderId, workspaceId },
        transaction,
      });

      if (!folder) {
        throw new Error('NOT_FOUND: Target folder not found in this workspace.');
      }

      if (folder.archivedAt !== null) {
        throw new Error('BAD_REQUEST: Cannot move task into an archived folder.');
      }
    }

    const oldFolderId = task.folderId;
    task.folderId = input.targetFolderId;
    await task.save({ transaction });

    // Propagate folder change to direct subtasks and audit each visible change.
    await moveDirectSubtasksToFolder(
      workspaceId,
      taskId,
      input.targetFolderId,
      actorId,
      transaction,
      options,
    );

    // Record Activity audit event for move
    await logActivity(
      workspaceId,
      task.id,
      actorId,
      'task.moved',
      { oldFolderId, newFolderId: input.targetFolderId, ...(options?.auditMetadata ?? {}) },
      transaction,
    );

    return formatTask(task);
  });
}

// ---------------------------------------------------------------------------
// Complete task (delegates to update)
// ---------------------------------------------------------------------------

export async function completeTaskImpl(
  actorId: string,
  workspaceId: string,
  taskId: string,
  input: CompleteTaskInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<Task> {
  return updateTaskImpl(
    actorId,
    workspaceId,
    taskId,
    {
      status: input.status,
      reviewNotes: input.reviewNotes,
    },
    options,
  );
}
