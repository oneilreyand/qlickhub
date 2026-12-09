import type { BugSource, BugStatus, UpdateBugInput, WorkspaceRole } from '@qlick/contracts';

const bugManagers: readonly WorkspaceRole[] = ['owner', 'admin', 'qa'];

/**
 * A Developer reads a Bug assigned to them, one they logged, or any Bug on a Feature they may
 * read (AUTH-013, BUG-SOURCES BI-P3). Other roles read every Bug in their Workspace.
 */
export function assertCanReadBug(
  role: WorkspaceRole,
  actorId: string,
  bug: { assigneeId: string | null; createdBy: string },
  canReadFeature = false,
): void {
  if (role !== 'dev' || bug.assigneeId === actorId || bug.createdBy === actorId || canReadFeature)
    return;
  throw new Error(
    'FORBIDDEN: Developers can only access Bugs assigned to them, logged by them, or on Features they work on.',
  );
}

/**
 * Owner/Admin/QA open Bugs from any source. A Developer may only log a `dev_finding`, which the
 * service stores as `needs_triage` (ADR-048). Product Owners cannot open Bugs.
 */
export function assertCanCreateBug(role: WorkspaceRole, source: BugSource): void {
  if (bugManagers.includes(role)) return;
  if (role === 'dev') {
    if (source === 'dev_finding') return;
    throw new Error('FORBIDDEN: Developers can only log their own findings (source dev_finding).');
  }
  throw new Error('FORBIDDEN: Only Owner, Admin, QA, or a Developer finding can open Bugs.');
}

export function assertCanReopenVerifiedBug(role: WorkspaceRole): void {
  if (bugManagers.includes(role)) return;
  throw new Error('FORBIDDEN: Only Owner, Admin, or QA can reopen a verified Bug.');
}

export function assertCanUpdateBug(
  role: WorkspaceRole,
  actorId: string,
  assigneeId: string | null,
  input: UpdateBugInput,
): void {
  if (bugManagers.includes(role)) return;

  if (role === 'dev' && assigneeId === actorId) {
    const changedFields = Object.keys(input).filter(
      (key) => !['workspaceId', 'bugId'].includes(key),
    );
    if (changedFields.every((field) => ['status', 'resolutionNotes'].includes(field))) return;
    throw new Error(
      'FORBIDDEN: Developers can only update status and resolution notes on assigned Bugs.',
    );
  }

  if (role === 'dev') {
    throw new Error('FORBIDDEN: Developers can only work Bugs assigned to them.');
  }
  throw new Error('FORBIDDEN: Product Owners have read-only Bug access.');
}

export function assertBugStatusTransition(
  role: WorkspaceRole,
  currentStatus: BugStatus,
  nextStatus: BugStatus,
): void {
  if (nextStatus === 'resolved') {
    throw new Error(
      'FORBIDDEN: Resolved Bug status is determined only by a formal Developer Resolution Event.',
    );
  }
  if (nextStatus === 'verified' || nextStatus === 'reopened') {
    throw new Error(
      'FORBIDDEN: Verified or reopened Bug status is determined only by a formal QA Retest Attempt.',
    );
  }
  if (currentStatus === nextStatus) {
    throw new Error('CONFLICT: Bug is already in the requested status.');
  }

  if (role === 'dev') {
    const allowed: Partial<Record<BugStatus, BugStatus[]>> = {
      open: ['in_progress'],
      reopened: ['in_progress'],
      in_progress: ['resolved'],
    };
    if (allowed[currentStatus]?.includes(nextStatus)) return;
    throw new Error(
      `FORBIDDEN: Invalid Developer Bug transition from "${currentStatus}" to "${nextStatus}".`,
    );
  }

  if (bugManagers.includes(role)) {
    const allowed: Partial<Record<BugStatus, BugStatus[]>> = {
      resolved: ['verified', 'reopened'],
      verified: ['reopened'],
    };
    if (allowed[currentStatus]?.includes(nextStatus)) return;
    throw new Error(
      `FORBIDDEN: QA verification policy does not allow transition from "${currentStatus}" to "${nextStatus}".`,
    );
  }

  throw new Error('FORBIDDEN: Product Owners have read-only Bug access.');
}

export function assertCanAddBugEvidence(
  role: WorkspaceRole,
  actorId: string,
  assigneeId: string | null,
  kind: 'triage' | 'resolution' = 'triage',
): void {
  if (role === 'owner' || role === 'admin') return;
  if (kind === 'triage') {
    if (role === 'qa') return;
    throw new Error('FORBIDDEN: Only QA, Admin, or Owner can attach triage evidence to a Bug.');
  }
  if (kind === 'resolution') {
    if (role === 'dev' && assigneeId === actorId) return;
    throw new Error(
      'FORBIDDEN: Only the assigned Developer, Admin, or Owner can attach resolution evidence to a Bug.',
    );
  }
  throw new Error('FORBIDDEN: You do not have permission to attach evidence to this Bug.');
}

/** Only QA, Owner, or Admin triage a `needs_triage` Bug (ADR-048, QA-011). */
export function assertCanTriageBug(role: WorkspaceRole): void {
  if (bugManagers.includes(role)) return;
  throw new Error('FORBIDDEN: Only Owner, Admin, or QA can triage Bugs.');
}
