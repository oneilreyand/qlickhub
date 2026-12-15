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

  it('keeps the generic text for an unknown conflict', () => {
    expect(getHumanReadableApiErrorMessage(409, 'CONFLICT', 'CONFLICT: Something new.')).toMatch(
      /telah berubah atau masih digunakan/,
    );
  });
});
