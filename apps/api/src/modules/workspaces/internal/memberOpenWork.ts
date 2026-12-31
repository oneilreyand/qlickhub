import { Op, type Transaction, type WhereOptions } from 'sequelize';
import type { FormerAssignee } from '@qlick/contracts';
import { BugModel, TaskModel, UserModel } from '../../../db/models/index.js';
import { WorkspaceMemberModel } from '../../../db/models/workspaceMember.js';

const OPEN_TASK_STATUSES = ['todo', 'in_progress', 'in_review', 'changes_requested'];
const OPEN_BUG_STATUSES = ['open', 'in_progress', 'resolved', 'reopened'];

/**
 * Work one member still has to finish or hand over. The same count holds back a removal and a role
 * change (AUTH-022, ADR-063).
 */
export async function countOpenWork(
  workspaceId: string,
  userId: string,
  transaction?: Transaction,
): Promise<{ tasks: number; bugs: number }> {
  const [tasks, bugs] = await Promise.all([
    TaskModel.count({
      where: { workspaceId, assigneeId: userId, status: { [Op.in]: OPEN_TASK_STATUSES } },
      transaction,
    }),
    BugModel.count({
      where: { workspaceId, assigneeId: userId, status: { [Op.in]: OPEN_BUG_STATUSES } },
      transaction,
    }),
  ]);
  return { tasks, bugs };
}

export async function assertNoOpenWorkForRoleChange(
  workspaceId: string,
  userId: string,
  transaction: Transaction,
): Promise<void> {
  const { tasks, bugs } = await countOpenWork(workspaceId, userId, transaction);
  if (tasks > 0 || bugs > 0) {
    throw new Error(
      `CONFLICT: Reassign or complete this member's active work before changing their role (${tasks} Task assignment(s), ${bugs} Bug assignment(s)).`,
    );
  }
}

export const openWorkKey = (workspaceId: string, userId: string) => `${workspaceId}:${userId}`;

/** Open work of everyone in these Workspaces, in two grouped queries. */
export async function openWorkByMember(workspaceIds: string[]): Promise<Map<string, number>> {
  const grouped = {
    attributes: ['workspaceId', 'assigneeId'],
    group: ['workspaceId', 'assigneeId'],
  };
  const where = (statuses: string[]): WhereOptions => ({
    workspaceId: { [Op.in]: workspaceIds },
    assigneeId: { [Op.ne]: null },
    status: { [Op.in]: statuses },
  });
  const groups = await Promise.all([
    TaskModel.count({ ...grouped, where: where(OPEN_TASK_STATUSES) }),
    BugModel.count({ ...grouped, where: where(OPEN_BUG_STATUSES) }),
  ]);
  const totals = new Map<string, number>();
  for (const row of groups.flat()) {
    const key = openWorkKey(String(row.workspaceId), String(row.assigneeId));
    totals.set(key, (totals.get(key) ?? 0) + Number(row.count));
  }
  return totals;
}

/**
 * Names of people who still have Tasks or Bugs in this Workspace but are no longer active members,
 * so their work keeps showing who did it (K12).
 */
export async function getFormerAssignees(workspaceId: string): Promise<FormerAssignee[]> {
  const assigned = {
    where: { workspaceId, assigneeId: { [Op.ne]: null } } as WhereOptions,
    attributes: ['assigneeId'],
    group: ['assigneeId'],
  };
  const [tasks, bugs, members] = await Promise.all([
    TaskModel.findAll(assigned),
    BugModel.findAll(assigned),
    WorkspaceMemberModel.findAll({ where: { workspaceId }, attributes: ['userId'] }),
  ]);
  const active = new Set(members.map((member) => member.userId));
  const ids = [...new Set([...tasks, ...bugs].map((row) => row.assigneeId!))].filter(
    (id) => !active.has(id),
  );
  if (ids.length === 0) return [];
  const users = await UserModel.findAll({
    where: { id: { [Op.in]: ids } },
    attributes: ['id', 'name'],
    paranoid: false,
    order: [['name', 'ASC']],
  });
  return users.map((user) => ({ userId: user.id, name: user.name }));
}
