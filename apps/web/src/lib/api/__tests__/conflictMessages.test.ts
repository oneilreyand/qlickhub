import { describe, expect, it } from 'vitest';
import { getHumanReadableApiErrorMessage } from '../apiClient';
import { explainConflict } from '../conflictMessages';

describe('conflict messages (UX-POLISH-AUDIT UXP-2)', () => {
  it('explains the Test Cycle baseline conflict instead of the generic text', () => {
    const message = getHumanReadableApiErrorMessage(
      409,
      'CONFLICT',
      'CONFLICT: Test Case revision Requirements must all belong to the Test Cycle readiness baseline.',
    );
    expect(message).toMatch(/Requirement di luar Baseline Kesiapan/);
    expect(message).not.toMatch(/telah berubah atau masih digunakan/);
  });

  it('explains both wordings of an already recorded retest', () => {
    expect(
      explainConflict(
        'CONFLICT: The contextual retest Result for this resolution is already recorded.',
      ),
    ).toMatch(/sudah tercatat/);
    expect(
      explainConflict(
        'CONFLICT: The contextual retest Result is already recorded for this resolution.',
      ),
    ).toMatch(/sudah tercatat/);
  });

  it('does not leak gate codes for a blocked QA Subtask completion', () => {
    const message = explainConflict(
      'CONFLICT: QA Subtask completion is blocked by persisted Feature evidence: EVIDENCE_MISSING, BUG_OPEN.',
    );
    expect(message).toBeDefined();
    expect(message).not.toMatch(/EVIDENCE_MISSING|BUG_OPEN/);
  });

  it.each([
    ['CONFLICT: Completed or canceled subtasks cannot change assignment.', /Buka kembali Subtask/],
    [
      'CONFLICT: Developer work can be approved or returned only while it is in review.',
      /setelah dikirim ke QA/,
    ],
    [
      "CONFLICT: Reassign or complete this member's active work before changing their role (2 Task assignment(s), 0 Bug assignment(s)).",
      /lalu ubah perannya/,
    ],
    [
      "CONFLICT: Reassign or complete this member's active work before removal (1 Task assignment(s), 0 Bug assignment(s)).",
      /lalu keluarkan dari Workspace/,
    ],
    [
      'CONFLICT: Test Case tidak dapat dihapus karena dipakai sebagai tindak lanjut Bug production (1 Bug). Ganti dulu Test Case tindak lanjut di Bug itu.',
      /tindak lanjut Bug production/,
    ],
    [
      'CONFLICT: Permanent deletion cannot remove Requirements used by delivery history (0 legacy Test Case reference(s), 1 Test Case mapping(s)). Mark them as deprecated instead.',
      /tidak bisa dihapus permanen/,
    ],
    [
      'CONFLICT: Permanent deletion is allowed only when every selected Requirement is linked exclusively to this task.',
      /Task atau Subtask lain/,
    ],
    ['CONFLICT: Workspace must be archived before permanent deletion.', /Arsipkan Workspace dulu/],
  ])('explains why a permanent deletion is refused: %s', (serverMessage, expected) => {
    expect(getHumanReadableApiErrorMessage(409, 'CONFLICT', serverMessage)).toMatch(expected);
  });

  it('keeps the generic text for an unknown conflict', () => {
    expect(getHumanReadableApiErrorMessage(409, 'CONFLICT', 'CONFLICT: Something new.')).toMatch(
      /telah berubah atau masih digunakan/,
    );
  });
});
