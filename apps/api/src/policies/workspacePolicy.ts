import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../http/middleware/authenticate.js';
import { WorkspaceMemberModel } from '../db/models/workspaceMember.js';
import { UserRole, WorkspaceRole } from '@qlick/contracts';

export interface WorkspaceRequest extends AuthenticatedRequest {
  workspaceMembership?: WorkspaceMemberModel;
}

const workspaceCreationRoles: readonly UserRole[] = ['owner', 'admin', 'po'];

export function canCreateWorkspace(userRole: UserRole | null | undefined): boolean {
  return Boolean(userRole && workspaceCreationRoles.includes(userRole));
}

/**
 * Checks if a workspace role matches an allowed role list.
 */
export function hasWorkspaceRole(userRole: WorkspaceRole, allowedRoles: WorkspaceRole[]): boolean {
  return allowedRoles.includes(userRole);
}

/**
 * Helper to check if role is owner or admin.
 */
export function isWorkspaceAdminOrOwner(userRole: WorkspaceRole): boolean {
  return userRole === 'owner' || userRole === 'admin';
}

export function canUpdateQaAssuranceRollout(userRole: WorkspaceRole): boolean {
  return isWorkspaceAdminOrOwner(userRole);
}

/**
 * Express middleware to enforce workspace membership and optional role checks.
 */
export const requireWorkspaceMember = (allowedRoles?: WorkspaceRole[]) => {
  return async (req: WorkspaceRequest, res: Response, next: NextFunction) => {
    const userId = req.user?.userId;
    const workspaceId =
      req.params.workspaceId ||
      req.params.projectId ||
      req.body?.workspaceId ||
      req.body?.projectId ||
      (typeof req.query?.workspaceId === 'string' ? req.query.workspaceId : undefined) ||
      (typeof req.query?.projectId === 'string' ? req.query.projectId : undefined);

    if (!userId) {
      return res.status(401).json({
        type: 'https://api.qa-hub.com/errors/unauthorized',
        title: 'Unauthorized',
        status: 401,
        detail: 'Authentication required.',
        code: 'UNAUTHORIZED',
      });
    }

    if (!workspaceId) {
      return res.status(400).json({
        type: 'https://api.qa-hub.com/errors/bad-request',
        title: 'Bad Request',
        status: 400,
        detail: 'Workspace ID is required.',
        code: 'BAD_REQUEST',
      });
    }

    try {
      const membership = await WorkspaceMemberModel.findOne({
        where: { workspaceId, userId },
      });

      if (!membership) {
        // MEMBER-ACCESS-HUB P5: the default scope already hides expired memberships; look again
        // only to explain why access ended.
        const expired = await WorkspaceMemberModel.unscoped().findOne({
          where: { workspaceId, userId },
          attributes: ['id', 'expiresAt'],
        });
        return res.status(403).json({
          type: 'https://api.qa-hub.com/errors/forbidden',
          title: 'Forbidden',
          status: 403,
          detail: expired?.expiresAt
            ? 'Akses Anda ke Workspace ini sudah berakhir. Hubungi Owner atau Admin Workspace.'
            : 'You are not a member of this workspace.',
          code: expired?.expiresAt ? 'MEMBERSHIP_EXPIRED' : 'FORBIDDEN',
        });
      }

      // ADR-049: `support` is denied everywhere unless a route lists it explicitly.
      const supportDenied = membership.role === 'support' && !allowedRoles?.includes('support');
      if (
        supportDenied ||
        (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(membership.role))
      ) {
        return res.status(403).json({
          type: 'https://api.qa-hub.com/errors/forbidden',
          title: 'Forbidden',
          status: 403,
          detail: `Role '${membership.role}' does not have permission for this action.`,
          code: 'FORBIDDEN',
        });
      }

      req.workspaceMembership = membership;
      return next();
    } catch (error) {
      return next(error);
    }
  };
};

/**
 * Express middleware to enforce permission to create new workspaces.
 * Allowed roles: 'owner', 'admin', 'po'.
 */
export const requireWorkspaceCreationPermission = () => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userRole = req.user?.role;

    if (!canCreateWorkspace(userRole)) {
      return res.status(403).json({
        type: 'https://api.qa-hub.com/errors/forbidden',
        title: 'Forbidden',
        status: 403,
        detail:
          'Only workspace owners, admins, and product owners are authorized to create new workspaces.',
        code: 'FORBIDDEN',
      });
    }

    return next();
  };
};

/**
 * Middleware requiring owner or admin role in workspace.
 */
export const requireWorkspaceAdmin = requireWorkspaceMember(['owner', 'admin']);
