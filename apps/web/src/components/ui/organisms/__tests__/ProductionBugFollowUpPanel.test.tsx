import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import type { BugWithContext } from '@qlick/contracts';
import { ProductionBugFollowUpPanel } from '../ProductionBugFollowUpPanel';

function makeBug(overrides: Partial<BugWithContext> = {}): BugWithContext {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    workspaceId: '22222222-2222-4222-8222-222222222222',
    featureTaskId: '33333333-3333-4333-8333-333333333333',
    requirementId: null,
    testResultId: null,
    environment: 'production',
    assigneeId: '44444444-4444-4444-8444-444444444444',
    title: 'Checkout gagal',
    severity: 'critical',
    status: 'resolved',
    source: 'production',
    scope: 'in_scope',
    escapeCause: null,
    escapeCauseNote: null,
    followUpTestCaseId: null,
    affectedUserCount: null,
    releaseId: null,
    productReleaseId: null,
    triageOutcome: null,
    duplicateOfBugId: null,
    triageNote: null,
    triagedBy: null,
    triagedAt: null,
    reproductionDetails: 'Error 500 di checkout',
    resolutionNotes: 'Fixed',
    createdBy: '55555555-5555-4555-8555-555555555555',
    resolvedAt: '2026-12-21T08:00:00.000Z',
    verifiedAt: null,
    createdAt: '2026-12-20T08:00:00.000Z',
    updatedAt: '2026-12-21T08:00:00.000Z',
    featureTask: { id: '33333333-3333-4333-8333-333333333333', title: 'Checkout' },
    requirement: null,
    assignee: null,
    bugEvidenceLinks: [],
    ...overrides,
  };
}

describe('ProductionBugFollowUpPanel', () => {
  test('renders nothing for non-production sources', () => {
    const { container } = render(
      <ProductionBugFollowUpPanel
        bug={makeBug({ source: 'qa_test', environment: 'staging' })}
        testCases={[]}
        canEdit
        isBusy={false}
        onSave={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  test('requires follow-up Test Case for no_test_case and submits valid payload', () => {
    const onSave = vi.fn();
    render(
      <ProductionBugFollowUpPanel
        bug={makeBug()}
        testCases={[{ id: '66666666-6666-4666-8666-666666666666', label: 'TC-1 · Bayar' }]}
        canEdit
        isBusy={false}
        onSave={onSave}
      />,
    );

    const saveBtn = screen.getByRole('button', { name: 'Simpan tindak lanjut' });
    expect(saveBtn).toBeDisabled();
    expect(saveBtn).toHaveAccessibleDescription('Pilih penyebab lolos untuk menyimpan.');

    fireEvent.change(screen.getByLabelText('Penyebab lolos (wajib)'), {
      target: { value: 'no_test_case' },
    });
    expect(saveBtn).toBeDisabled();
    expect(saveBtn).toHaveAccessibleDescription('Pilih Test Case tindak lanjut untuk menyimpan.');

    fireEvent.change(screen.getByLabelText(/Test Case tindak lanjut/), {
      target: { value: '66666666-6666-4666-8666-666666666666' },
    });
    fireEvent.change(screen.getByLabelText('Jumlah user terdampak (opsional)'), {
      target: { value: '42' },
    });
    expect(saveBtn).not.toBeDisabled();
    expect(screen.queryByText(/untuk menyimpan\.$/)).toBeNull();

    fireEvent.click(saveBtn);
    expect(onSave).toHaveBeenCalledWith({
      escapeCause: 'no_test_case',
      escapeCauseNote: null,
      followUpTestCaseId: '66666666-6666-4666-8666-666666666666',
      affectedUserCount: 42,
    });
  });

  test('renders read-only summary when canEdit is false', () => {
    render(
      <ProductionBugFollowUpPanel
        bug={makeBug({
          escapeCause: 'outside_qa_scope',
          escapeCauseNote: 'Third-party outage',
          affectedUserCount: 15,
        })}
        testCases={[]}
        canEdit={false}
        isBusy={false}
        onSave={vi.fn()}
      />,
    );

    expect(screen.getByText('Lengkap')).toBeInTheDocument();
    expect(screen.getByText('Di luar scope QA')).toBeInTheDocument();
    expect(screen.getByText('Third-party outage')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Simpan tindak lanjut' })).not.toBeInTheDocument();
  });
});
