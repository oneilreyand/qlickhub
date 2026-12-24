import type { WorkspaceRole } from '@qlick/contracts';

export function assertCanReadTestManagement(role: WorkspaceRole): void {
  if (role) return;
  throw new Error('FORBIDDEN: You must be a workspace member to view test management.');
}

export function assertCanManageTestCaseDefinition(role: WorkspaceRole): void {
  if (role === 'owner' || role === 'admin' || role === 'po') return;
  throw new Error(
    'FORBIDDEN: Only Product Owner, Admin, or Owner members can manage Test Case definitions.',
  );
}

export function assertCanCreateTestCase(role: WorkspaceRole): void {
  if (role === 'qa') return;
  throw new Error('FORBIDDEN: Only QA Engineer members can create draft Test Cases.');
}

const lifecycleTransitions: Record<
  'draft' | 'in_review' | 'active' | 'archived',
  readonly ('draft' | 'in_review' | 'active' | 'archived')[]
> = {
  draft: ['in_review', 'active'],
  in_review: ['draft', 'active'],
  active: ['draft', 'archived'],
  archived: [],
};

export function assertCanUpdateTestCase(
  role: WorkspaceRole,
  currentStatus: 'draft' | 'in_review' | 'active' | 'archived',
  requestedStatus?: 'draft' | 'in_review' | 'active' | 'archived',
  hasDefinitionChanges = false,
  hasQaActivationScope = false,
): void {
  if (role === 'owner' || role === 'admin' || role === 'po') {
    if (hasDefinitionChanges) {
      throw new Error(
        'FORBIDDEN: Product Owner, Admin, and Owner can review lifecycle status but cannot alter a Test Case definition.',
      );
    }
    if (!requestedStatus || requestedStatus === currentStatus) return;
    if (lifecycleTransitions[currentStatus].includes(requestedStatus)) return;
    throw new Error(
      `BAD_REQUEST: Invalid Test Case lifecycle transition from ${currentStatus} to ${requestedStatus}.`,
    );
  }
  if (role === 'qa') {
    if (
      currentStatus === 'draft' &&
      (!requestedStatus ||
        ['draft', 'in_review'].includes(requestedStatus) ||
        (requestedStatus === 'active' && hasQaActivationScope))
    ) {
      return;
    }
    if (
      currentStatus === 'active' &&
      (!requestedStatus || requestedStatus === 'active') &&
      hasDefinitionChanges &&
      hasQaActivationScope
    ) {
      return;
    }
  }
  throw new Error(
    'FORBIDDEN: QA can edit draft Test Cases, edit active Test Cases within their assigned QA Subtask scope, and activate them only within the proven scope of their assigned QA Subtask; only Product Owner, Admin, or Owner can request revision or archive.',
  );
}

/** ADR-058: QA owns Test Case definitions, so only QA imports them, in either mode. */
export function assertCanImportTestCases(role: WorkspaceRole): void {
  if (role === 'qa') return;
  throw new Error('FORBIDDEN: Hanya QA yang dapat mengimpor Test Case.');
}

/** Import history stays readable for planners, who oversee the Workspace. */
export function assertCanReadTestCaseImports(role: WorkspaceRole): void {
  if (role === 'owner' || role === 'admin' || role === 'po' || role === 'qa') return;
  throw new Error('FORBIDDEN: Hanya QA, PO, Admin, dan Owner yang dapat melihat riwayat impor.');
}

export function assertCanExecuteTestRun(role: WorkspaceRole): void {
  if (role === 'qa') return;
  throw new Error('FORBIDDEN: Only QA Engineer members can execute Test Runs.');
}

export function assertCanAddTestResultEvidence(role: WorkspaceRole): void {
  if (role === 'qa') return;
  throw new Error('FORBIDDEN: Only QA Engineer members can add Test Result evidence.');
}

export function assertCanDeleteTestCase(
  role: WorkspaceRole,
  actorId: string,
  createdBy: string,
): void {
  if (role === 'owner' || role === 'admin' || role === 'po') return;
  if (role === 'qa' && actorId === createdBy) return;
  throw new Error(
    'FORBIDDEN: Only the creator QA or Product Owner/Admin/Owner may delete this Test Case.',
  );
}
