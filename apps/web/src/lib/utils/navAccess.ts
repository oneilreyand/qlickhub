/**
 * Menu visibility helpers shared by the Sidebar and pages. UI visibility is not authorization
 * (AUTH-001): the API still decides what each person may read or change.
 */

interface WorkspaceRoleSource {
  role?: string | null;
  myRole?: string | null;
}

export function normalizeRole(workspace: WorkspaceRoleSource | null | undefined): string {
  return (workspace?.role || workspace?.myRole || '').toLowerCase();
}

/** Owner and Admin manage people and see the cross-workspace Leader Hub. */
export function isManagerRole(role: string): boolean {
  return role === 'owner' || role === 'admin';
}

/** Leader Hub and Tim & Akses span every Workspace, so one managed Workspace is enough. */
export function managesAnyWorkspace(workspaces: WorkspaceRoleSource[]): boolean {
  return workspaces.some((workspace) => isManagerRole(normalizeRole(workspace)));
}

/** USER-TICKETS (ADR-049): tickets carry reporter data, so only these roles read them. */
export const USER_TICKET_ROLES = ['owner', 'admin', 'qa', 'support'] as const;

export function canReadUserTickets(role: string): boolean {
  return (USER_TICKET_ROLES as readonly string[]).includes(role);
}
