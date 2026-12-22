import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { ReleaseDetail as ReleaseDetailData } from '@qlick/contracts';
import { ReleaseDetail } from '../ReleaseDetail';

const baseRelease: ReleaseDetailData = {
  id: '11111111-1111-4111-8111-111111111111',
  workspaceId: '22222222-2222-4222-8222-222222222222',
  version: 'v1.2.0',
  environment: 'production',
  plannedReleaseDate: '2026-12-25',
  releasedAt: '2026-12-25T10:00:00.000Z',
  qaCoordinator: { id: '33333333-3333-4333-8333-333333333333', name: 'Dea QA' },
  qaDecision: 'go',
  qaDecisionNote: 'Siap rilis',
  qaDecidedAt: '2026-12-25T09:00:00.000Z',
  poApprovedBy: { id: '44444444-4444-4444-8444-444444444444', name: 'Budi PO' },
  poApprovedAt: '2026-12-25T09:30:00.000Z',
  status: 'released',
  createdBy: '33333333-3333-4333-8333-333333333333',
  gateOk: true,
  featureCount: 1,
  productionBugCount: 2,
  pendingFollowUpCount: 1,
  createdAt: '2026-12-24T08:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
  features: [
    {
      featureTaskId: '55555555-5555-4555-8555-555555555555',
      title: 'Refund parsial',
      status: 'done',
      approvedDecisionAt: '2026-12-24T12:00:00.000Z',
      readinessPassed: true,
      productionBugCount: 2,
      addedAt: '2026-12-24T12:30:00.000Z',
    },
  ],
  productionBugs: [
    {
      id: '66666666-6666-4666-8666-666666666666',
      featureTaskId: '55555555-5555-4555-8555-555555555555',
      featureTitle: 'Refund parsial',
      title: 'Nominal salah',
      severity: 'high',
      scope: 'in_scope',
      status: 'open',
      escapeCause: null,
      followUpTestCaseId: null,
      affectedUserCount: null,
      needsFollowUp: true,
      createdAt: '2026-12-28T10:00:00.000Z',
      daysSinceRelease: 3,
    },
    {
      id: '77777777-7777-4777-8777-777777777777',
      featureTaskId: '55555555-5555-4555-8555-555555555555',
      featureTitle: 'Refund parsial',
      title: 'Label minor typo',
      severity: 'low',
      scope: 'out_of_scope',
      status: 'verified',
      escapeCause: 'outside_qa_scope',
      followUpTestCaseId: null,
      affectedUserCount: 1,
      needsFollowUp: false,
      createdAt: '2026-12-29T10:00:00.000Z',
      daysSinceRelease: 4,
    },
  ],
  controls: {
    pendingFollowUpCount: 1,
    fixedNotVerifiedCount: 0,
  },
};

describe('ReleaseDetail (AC-6.7)', () => {
  it('renders Q3 gate badge, KPI severity labels, and filters pending follow-up bugs', () => {
    render(
      <MemoryRouter>
        <ReleaseDetail
          release={baseRelease}
          currentUserId="33333333-3333-4333-8333-333333333333"
          userRole="qa"
          eligibleFeatures={[]}
          isBusy={false}
          onAddFeature={vi.fn()}
          onRemoveFeature={vi.fn()}
          onRecordQaDecision={vi.fn()}
          onRecordPoApproval={vi.fn()}
          onMarkReleased={vi.fn()}
          onCancelRelease={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Gate Q3 lulus')).toBeInTheDocument();
    expect(screen.getByText('Refund parsial')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Bug produksi/i }));
    expect(screen.getByText('Nominal salah')).toBeInTheDocument();
    expect(screen.getByText('Major')).toBeInTheDocument();
    expect(screen.getByText('Label minor typo')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Belum ditindaklanjuti saja/i));
    expect(screen.getByText('Nominal salah')).toBeInTheDocument();
    expect(screen.queryByText('Label minor typo')).toBeNull();
  });

  it('disables PO approval until QA records Go and hides actions for Dev', () => {
    const draftRelease: ReleaseDetailData = {
      ...baseRelease,
      status: 'draft',
      releasedAt: null,
      qaDecision: null,
      qaDecidedAt: null,
      poApprovedBy: null,
      poApprovedAt: null,
      gateOk: null,
    };
    const { rerender } = render(
      <MemoryRouter>
        <ReleaseDetail
          release={draftRelease}
          currentUserId="44444444-4444-4444-8444-444444444444"
          userRole="po"
          eligibleFeatures={[]}
          isBusy={false}
          onAddFeature={vi.fn()}
          onRemoveFeature={vi.fn()}
          onRecordQaDecision={vi.fn()}
          onRecordPoApproval={vi.fn()}
          onMarkReleased={vi.fn()}
          onCancelRelease={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Setujui Rilis' })).toBeDisabled();

    rerender(
      <MemoryRouter>
        <ReleaseDetail
          release={draftRelease}
          currentUserId="99999999-9999-4999-8999-999999999999"
          userRole="dev"
          eligibleFeatures={[]}
          isBusy={false}
          onAddFeature={vi.fn()}
          onRemoveFeature={vi.fn()}
          onRecordQaDecision={vi.fn()}
          onRecordPoApproval={vi.fn()}
          onMarkReleased={vi.fn()}
          onCancelRelease={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: 'Setujui Rilis' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Catat Go/No-Go' })).toBeNull();
  });
});
