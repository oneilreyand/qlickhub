import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { prdQaService } from '../../../../../lib/api/prdQaService';
import { FeaturePrdQaCard } from '../FeaturePrdQaCard';

vi.mock('../../../../../lib/api/prdQaService', () => ({
  prdQaService: {
    getMilestone: vi.fn(),
    markReceived: vi.fn(),
    markReviewed: vi.fn(),
    correctMilestone: vi.fn(),
  },
}));

const WS_ID = '11111111-1111-4111-8111-111111111111';
const FEATURE_ID = '22222222-2222-4222-8222-222222222222';
const RECEIVED_MILESTONE = {
  id: '33333333-3333-4333-8333-333333333333',
  workspaceId: WS_ID,
  featureTaskId: FEATURE_ID,
  receivedAt: '2026-12-20T09:00:00.000Z',
  receivedBy: { id: '44444444-4444-4444-8444-444444444444', name: 'QA User' },
  reviewedAt: null,
  reviewedBy: null,
  createdAt: '2026-12-20T09:00:00.000Z',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

describe('FeaturePrdQaCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('QA can mark PRD diterima then PRD sudah direview', async () => {
    vi.mocked(prdQaService.getMilestone).mockResolvedValue({ milestone: null });
    vi.mocked(prdQaService.markReceived).mockResolvedValue({ milestone: RECEIVED_MILESTONE });
    vi.mocked(prdQaService.markReviewed).mockResolvedValue({
      milestone: {
        ...RECEIVED_MILESTONE,
        reviewedAt: '2026-12-20T10:00:00.000Z',
        reviewedBy: RECEIVED_MILESTONE.receivedBy,
      },
    });

    render(<FeaturePrdQaCard workspaceId={WS_ID} featureTaskId={FEATURE_ID} userRole="qa" />);

    const receivedBtn = await screen.findByRole('button', { name: 'PRD diterima' });
    const reviewedBtn = screen.getByRole('button', { name: 'PRD sudah direview' });
    expect(reviewedBtn).toBeDisabled();

    fireEvent.click(receivedBtn);
    await waitFor(() => expect(prdQaService.markReceived).toHaveBeenCalledWith(WS_ID, FEATURE_ID));
    expect(await screen.findByText('Diterima')).toBeInTheDocument();
    expect(reviewedBtn).not.toBeDisabled();

    fireEvent.click(reviewedBtn);
    await waitFor(() => expect(prdQaService.markReviewed).toHaveBeenCalledWith(WS_ID, FEATURE_ID));
    expect(await screen.findByText('Direview')).toBeInTheDocument();
  });

  test('Owner sees Koreksi tanggal form with mandatory reason', async () => {
    vi.mocked(prdQaService.getMilestone).mockResolvedValue({ milestone: RECEIVED_MILESTONE });
    vi.mocked(prdQaService.correctMilestone).mockResolvedValue({
      milestone: { ...RECEIVED_MILESTONE, receivedAt: '2026-12-19T09:00:00.000Z' },
    });

    render(<FeaturePrdQaCard workspaceId={WS_ID} featureTaskId={FEATURE_ID} userRole="owner" />);

    const editBtn = await screen.findByRole('button', { name: 'Koreksi tanggal' });
    expect(screen.queryByRole('button', { name: 'PRD diterima' })).not.toBeInTheDocument();

    fireEvent.click(editBtn);
    const submitBtn = screen.getByRole('button', { name: 'Simpan koreksi' });
    expect(submitBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Alasan koreksi (wajib)'), {
      target: { value: 'Diterima lewat email kemarin' },
    });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);
    await waitFor(() =>
      expect(prdQaService.correctMilestone).toHaveBeenCalledWith(
        WS_ID,
        FEATURE_ID,
        expect.objectContaining({
          field: 'received_at',
          reason: 'Diterima lewat email kemarin',
        }),
      ),
    );
  });

  test('Developer sees read-only milestone status with no mutation buttons', async () => {
    vi.mocked(prdQaService.getMilestone).mockResolvedValue({ milestone: RECEIVED_MILESTONE });

    render(<FeaturePrdQaCard workspaceId={WS_ID} featureTaskId={FEATURE_ID} userRole="dev" />);

    expect(await screen.findByText('Diterima')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PRD diterima' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Koreksi tanggal' })).not.toBeInTheDocument();
  });
});
