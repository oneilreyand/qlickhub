import type { Request, RequestHandler } from 'express';
import type { WorkspaceRole } from '@qlick/contracts';
import { Op } from 'sequelize';
import { TaskModel, WorkspaceMemberModel, WorkspaceModel } from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { assertTaskAccessForActor } from '../tasks/internal/taskAccess.js';

/**
 * Wraps an Express middleware so it only runs when `isEnabled(req)` returns a truthy value;
 * otherwise passes straight through to `next()`.
 */
export function guardEnabled(
  isEnabled: (req: Request) => unknown,
  middleware: RequestHandler,
): RequestHandler {
  return (req, res, next) => {
    if (!isEnabled(req)) {
      next();
      return;
    }
    middleware(req, res, next);
  };
}

export interface McpMutationOptions {
  clientId?: string;
}

/**
 * Canonical audit metadata attached to `task_activity` / `bug_activities` inside the same
 * SQL transaction whenever a mutation executes through MCP (`ADR-052`). Never includes secrets.
 */
export function buildMcpAuditMetadata(options?: McpMutationOptions): Record<string, unknown> {
  return {
    actorType: 'agent',
    via: 'mcp',
    ...(options?.clientId ? { clientId: options.clientId } : {}),
  };
}

/**
 * Enforces active non-`support` Workspace membership (`ADR-049`) FIRST (preserving `FORBIDDEN:`
 * without leaking whether an arbitrary foreign Workspace is archived), then rejects archived
 * Workspaces (`CONFLICT:`) since `/mcp` mounts before `rejectArchivedWorkspaceMutation` middleware.
 */
export async function assertWorkspaceActive(
  workspaceId: string,
  actorId: string,
  options?: { allowSupport?: boolean; allowedRoles?: readonly WorkspaceRole[] },
) {
  const membership = await requireActiveMember(workspaceId, actorId, undefined, {
    allowSupport: options?.allowSupport,
  });
  if (options?.allowedRoles && !options.allowedRoles.includes(membership.role)) {
    throw new Error('FORBIDDEN: Your role in this Workspace cannot perform this action.');
  }
  const workspace = await WorkspaceModel.findByPk(workspaceId, {
    attributes: ['id', 'archivedAt'],
  });
  if (!workspace) {
    throw new Error('NOT_FOUND: Workspace not found.');
  }
  if (workspace.archivedAt) {
    throw new Error(
      'CONFLICT: This Workspace is archived and read-only. Restore it before making changes.',
    );
  }
  return { membership, workspace };
}

/**
 * Shared ADR-043 / AUTH-013 task-read guard mirroring `requireTaskReadAccess` middleware so
 * task-scoped MCP tools enforce identical access rules as REST endpoints.
 */
export async function assertTaskReadable(workspaceId: string, taskId: string, actorId: string) {
  const membership = await requireActiveMember(workspaceId, actorId);
  const task = await TaskModel.findOne({
    where: { id: taskId, workspaceId },
    attributes: ['id', 'parentTaskId', 'assigneeId', 'reporterId'],
  });
  if (!task) {
    throw new Error('NOT_FOUND: Task not found in this workspace.');
  }
  await assertTaskAccessForActor(workspaceId, task, actorId, membership.role);
  return { membership, task };
}

/**
 * Verifies the caller holds at least one active non-`support` membership in a non-archived
 * Workspace before serving user-scoped (`/me/*`, `/notifications`) MCP tools (`K4`).
 */
export async function assertHasNonSupportActiveMembership(actorId: string): Promise<void> {
  const row = await WorkspaceMemberModel.findOne({
    where: { userId: actorId, role: { [Op.ne]: 'support' } },
    include: [
      {
        model: WorkspaceModel,
        as: 'workspace',
        where: { archivedAt: null },
        attributes: ['id'],
        required: true,
      },
    ],
    attributes: ['id'],
  });
  if (!row) {
    throw new Error(
      'FORBIDDEN: Requires an active non-support membership in a non-archived Workspace.',
    );
  }
}
