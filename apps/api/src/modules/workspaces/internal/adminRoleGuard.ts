import { Op, type Transaction } from 'sequelize';
import { WorkspaceMemberModel } from '../../../db/models/workspaceMember.js';

/**
 * OWNER-ONLY-ADMIN-ROLE (ADR-053, AUTH-018): only the Workspace Owner may grant the Admin role,
 * change an Admin's role, or remove an Admin (removal and access end dates were already guarded).
 * An Admin who could promote others could not later change them, and Admins could demote each
 * other. Returns the Workspace ids where the actor is Owner.
 */
export async function ownedWorkspaceIds(
  actorId: string,
  workspaceIds: string[],
  transaction?: Transaction,
): Promise<Set<string>> {
  if (workspaceIds.length === 0) return new Set();
  const rows = await WorkspaceMemberModel.findAll({
    where: { userId: actorId, role: 'owner', workspaceId: { [Op.in]: workspaceIds } },
    attributes: ['workspaceId'],
    transaction,
  });
  return new Set(rows.map((row) => row.workspaceId));
}

export const ADMIN_GRANT_FORBIDDEN =
  'FORBIDDEN: Hanya Owner Workspace yang bisa memberi peran Admin.';
export const ADMIN_CHANGE_FORBIDDEN =
  'FORBIDDEN: Hanya Owner Workspace yang bisa mengubah peran Admin.';
export const ADMIN_IMPORT_ROW_ERROR = 'Hanya Owner Workspace yang bisa memberi peran Admin.';
