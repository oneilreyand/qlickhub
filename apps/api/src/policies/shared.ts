import type { WorkspaceRole } from '@qlick/contracts';

/**
 * The set of Workspace roles that carry admin authority.
 * Admins and owners manage Workspace configuration, member access, and governance overrides.
 */
export const ADMIN_ROLES: readonly WorkspaceRole[] = ['owner', 'admin'];

/**
 * Returns true when `role` is `owner` or `admin`.
 *
 * Canonical definition — do not redeclare ['owner', 'admin'] in policy, route, or service files.
 * Import from here:
 *   import { ADMIN_ROLES, isAdmin } from '../policies/shared.js';
 */
export function isAdmin(role: WorkspaceRole): boolean {
  return ADMIN_ROLES.includes(role);
}

/**
 * The set of Workspace roles that carry planner authority.
 * Planners can create, edit, schedule, and publish tasks, requirements,
 * test cases, and release decisions.
 */
export const PLANNER_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'po'];

/**
 * Returns true when `role` has planner authority.
 *
 * Canonical definition — do not redeclare isPlanner in individual policy files.
 * Import from here:
 *   import { isPlanner } from '../policies/shared.js';
 */
export function isPlanner(role: WorkspaceRole): boolean {
  return PLANNER_ROLES.includes(role);
}
