import { UserModel } from '../../../db/models/user.js';
import { TaskModel } from '../../../db/models/task.js';
import { TaskActivityModel } from '../../../db/models/taskActivity.js';
import { BugModel } from '../../../db/models/bug.js';
import { BugActivityModel } from '../../../db/models/bugActivity.js';
import { TestCaseModel } from '../../../db/models/testCase.js';
import { TestCaseActivityModel } from '../../../db/models/testCaseActivity.js';
import { WorkFolderModel } from '../../../db/models/workFolder.js';
import { FolderActivityModel } from '../../../db/models/folderActivity.js';
import { WorkspaceMembershipActivityModel } from '../../../db/models/workspaceMembershipActivity.js';
import { WorkspaceMemberModel } from '../../../db/models/workspaceMember.js';
import { TestRunModel } from '../../../db/models/testRun.js';
import {
  isRunReadable,
  loadFeatureReadScope,
  readableTestCaseIds,
} from '../../tasks/internal/featureContentAccess.js';
import { withoutRelationTarget } from '../../tasks/internal/taskRelations.js';
import { Op, type WhereOptions } from 'sequelize';
import {
  WorkspaceActivityQuery,
  WorkspaceActivityListResponse,
  WorkspaceActivityItem,
} from '@qlick/contracts';
import { iso } from '../../../utils/dateUtils.js';

interface ActivityActorJson {
  name?: string | null;
  email?: string | null;
}

interface ActivityTargetUserJson {
  name?: string | null;
  email?: string | null;
}

interface TaskActivityJson {
  id: string;
  workspaceId: string;
  taskId: string;
  actorId?: string | null;
  actor?: ActivityActorJson | null;
  task?: { title?: string | null } | null;
  action: string;
  metadataJson?: Record<string, unknown> | null;
  createdAt?: Date | string | null;
}

interface BugActivityJson {
  id: string;
  workspaceId: string;
  bugId: string;
  actorId?: string | null;
  actor?: ActivityActorJson | null;
  bug?: { title?: string | null } | null;
  action: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date | string | null;
}

interface TestCaseActivityJson {
  id: string;
  workspaceId: string;
  testCaseId: string;
  actorId?: string | null;
  actor?: ActivityActorJson | null;
  testCase?: { title?: string | null } | null;
  action: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date | string | null;
}

interface FolderActivityJson {
  id: string;
  workspaceId: string;
  folderId: string;
  actorId?: string | null;
  actor?: ActivityActorJson | null;
  folder?: { name?: string | null } | null;
  action: string;
  metadataJson?: Record<string, unknown> | null;
  createdAt?: Date | string | null;
}

interface MembershipActivityJson {
  id: string;
  workspaceId: string;
  targetUserId: string;
  actorId?: string | null;
  actor?: ActivityActorJson | null;
  targetUser?: ActivityTargetUserJson | null;
  action: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date | string | null;
}

function buildWorkspaceActivityItem(params: {
  id: string;
  workspaceId: string;
  entityType: WorkspaceActivityItem['entityType'];
  entityId: string;
  entityTitle?: string | null;
  actorId?: string | null;
  actor?: ActivityActorJson | null;
  action: string;
  metadataJson?: Record<string, unknown> | null;
  createdAt?: Date | string | null;
}): WorkspaceActivityItem {
  return {
    id: params.id,
    workspaceId: params.workspaceId,
    entityType: params.entityType,
    entityId: params.entityId,
    entityTitle: params.entityTitle || null,
    actorId: params.actorId || null,
    actorName: params.actor?.name || params.actor?.email || null,
    action: params.action,
    metadataJson: params.metadataJson || null,
    createdAt: iso(params.createdAt),
  };
}

/**
 * Limits the feed to Features the reader may open (AUTH-013, ADR-062). `null` means no limit. QA reads
 * every Bug for triage (QA-011); a Developer reads the same Bugs as in the Bug list. Folder and
 * membership events carry no Feature content.
 */
async function loadActivityLimits(
  workspaceId: string,
  actorId: string,
  entityType: WorkspaceActivityQuery['entityType'],
) {
  const membership = await WorkspaceMemberModel.findOne({
    where: { workspaceId, userId: actorId },
    attributes: ['role'],
  });
  const role = membership?.role ?? 'support';
  const scope = await loadFeatureReadScope(workspaceId, actorId, role);
  if (scope === null) return null;

  const featureIds = [...scope];
  const withTestCases = !entityType || entityType === 'test_case';
  const [tasks, bugs, testCases, runs] = await Promise.all([
    TaskModel.findAll({
      where: {
        workspaceId,
        [Op.or]: [
          { id: { [Op.in]: featureIds } },
          { parentTaskId: { [Op.in]: featureIds } },
          { assigneeId: actorId },
          { reporterId: actorId },
        ],
      },
      attributes: ['id'],
      paranoid: false,
    }),
    role === 'qa'
      ? null
      : BugModel.findAll({
          where: {
            workspaceId,
            [Op.or]: [
              { assigneeId: actorId },
              { createdBy: actorId },
              { featureTaskId: { [Op.in]: featureIds } },
            ],
          },
          attributes: ['id'],
        }),
    withTestCases
      ? TestCaseModel.findAll({ where: { workspaceId }, attributes: ['id', 'createdBy'] })
      : [],
    withTestCases
      ? TestRunModel.findAll({
          where: { workspaceId, featureTaskId: { [Op.ne]: null } },
          attributes: ['id', 'featureTaskId', 'executorId'],
        })
      : [],
  ]);
  const readableCases = await readableTestCaseIds(workspaceId, testCases, scope, actorId);
  const hiddenRunIds = runs
    .filter((run) => !isRunReadable(scope, run, actorId))
    .map((run) => run.id);
  return {
    task: { taskId: { [Op.in]: tasks.map((task) => task.id) } },
    bug: bugs ? { bugId: { [Op.in]: bugs.map((bug) => bug.id) } } : {},
    testCase: {
      testCaseId: { [Op.in]: [...readableCases] },
      ...(hiddenRunIds.length > 0 && {
        testRunId: { [Op.or]: [null, { [Op.notIn]: hiddenRunIds }] },
      }),
    },
  };
}

export async function listWorkspaceActivities(
  workspaceId: string,
  query: WorkspaceActivityQuery,
  actorId: string,
): Promise<WorkspaceActivityListResponse> {
  const page = query.page || 1;
  const limit = query.limit || 50;
  const offset = (page - 1) * limit;

  const items: WorkspaceActivityItem[] = [];

  const dateWhere: WhereOptions = {};
  if (query.startDate && query.endDate) {
    dateWhere.createdAt = { [Op.between]: [new Date(query.startDate), new Date(query.endDate)] };
  } else if (query.startDate) {
    dateWhere.createdAt = { [Op.gte]: new Date(query.startDate) };
  } else if (query.endDate) {
    dateWhere.createdAt = { [Op.lte]: new Date(query.endDate) };
  }

  const actorFilter = query.actorId ? { actorId: query.actorId } : {};
  const baseQuery = {
    where: { workspaceId, ...actorFilter, ...dateWhere },
    order: [['createdAt', 'DESC']] as [['createdAt', 'DESC']],
    limit: limit * page,
  };

  const limits = await loadActivityLimits(workspaceId, actorId, query.entityType);

  if (!query.entityType || query.entityType === 'task') {
    const taskActivities = await TaskActivityModel.findAll({
      ...baseQuery,
      where: { ...baseQuery.where, ...limits?.task },
      include: [
        { model: UserModel, as: 'actor', attributes: ['id', 'name', 'email'] },
        { model: TaskModel, as: 'task', attributes: ['id', 'title'] },
      ],
    });
    for (const act of taskActivities) {
      const json = act.toJSON() as TaskActivityJson;
      items.push(
        buildWorkspaceActivityItem({
          ...json,
          entityType: 'task',
          entityId: json.taskId,
          entityTitle: json.task?.title,
          metadataJson: withoutRelationTarget(json.metadataJson),
        }),
      );
    }
  }

  if (!query.entityType || query.entityType === 'bug') {
    const bugActivities = await BugActivityModel.findAll({
      ...baseQuery,
      where: { ...baseQuery.where, ...limits?.bug },
      include: [
        { model: UserModel, as: 'actor', attributes: ['id', 'name', 'email'] },
        { model: BugModel, as: 'bug', attributes: ['id', 'title'] },
      ],
    });
    for (const act of bugActivities) {
      const json = act.toJSON() as BugActivityJson;
      items.push(
        buildWorkspaceActivityItem({
          ...json,
          entityType: 'bug',
          entityId: json.bugId,
          entityTitle: json.bug?.title,
          metadataJson: json.metadata,
        }),
      );
    }
  }

  if (!query.entityType || query.entityType === 'test_case') {
    const testActivities = await TestCaseActivityModel.findAll({
      ...baseQuery,
      where: { ...baseQuery.where, ...limits?.testCase },
      include: [
        { model: UserModel, as: 'actor', attributes: ['id', 'name', 'email'] },
        { model: TestCaseModel, as: 'testCase', attributes: ['id', 'title'] },
      ],
    });
    for (const act of testActivities) {
      const json = act.toJSON() as TestCaseActivityJson;
      items.push(
        buildWorkspaceActivityItem({
          ...json,
          entityType: 'test_case',
          entityId: json.testCaseId,
          entityTitle: json.testCase?.title,
          metadataJson: json.metadata,
        }),
      );
    }
  }

  if (!query.entityType || query.entityType === 'folder') {
    const folderActivities = await FolderActivityModel.findAll({
      ...baseQuery,
      include: [
        { model: UserModel, as: 'actor', attributes: ['id', 'name', 'email'] },
        { model: WorkFolderModel, as: 'folder', attributes: ['id', 'name'] },
      ],
    });
    for (const act of folderActivities) {
      const json = act.toJSON() as FolderActivityJson;
      items.push(
        buildWorkspaceActivityItem({
          ...json,
          entityType: 'folder',
          entityId: json.folderId,
          entityTitle: json.folder?.name,
        }),
      );
    }
  }

  if (!query.entityType || query.entityType === 'workspace_membership') {
    const memberActivities = await WorkspaceMembershipActivityModel.findAll({
      ...baseQuery,
      include: [
        { model: UserModel, as: 'actor', attributes: ['id', 'name', 'email'] },
        { model: UserModel, as: 'targetUser', attributes: ['id', 'name', 'email'] },
      ],
    });
    for (const act of memberActivities) {
      const json = act.toJSON() as MembershipActivityJson;
      items.push(
        buildWorkspaceActivityItem({
          ...json,
          entityType: 'workspace_membership',
          entityId: json.targetUserId,
          entityTitle: json.targetUser?.name || json.targetUser?.email,
          metadataJson: json.metadata,
        }),
      );
    }
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const total = items.length;
  const paginated = items.slice(offset, offset + limit);

  return {
    activities: paginated,
    total,
    page,
    limit,
  };
}
