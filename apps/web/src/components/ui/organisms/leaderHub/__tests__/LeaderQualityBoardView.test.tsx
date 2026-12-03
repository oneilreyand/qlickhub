import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { LeaderQualityBoard } from '@qlick/contracts';
import { LeaderQualityBoardView } from '../LeaderQualityBoardView';

const FEATURE_A = '22222222-2222-4222-a222-222222222222';
const FEATURE_B = '22222222-2222-4222-a222-222222222223';
const WS = '33333333-3333-4333-a333-333333333333';

const qualityBoard = (): LeaderQualityBoard => ({
  timeframe: 'month',
  from: '2026-11-03T00:00:00.000Z',
  to: '2026-12-03T00:00:00.000Z',
  stagingBugs: 22,
  productionBugs: 2,
  defectEscape: { count: 2, of: 24, percent: 8.3 },
  reopen: { count: 2, of: 22, percent: 9.1 },
  firstPass: { count: 21, of: 25, percent: 84, withoutHistory: 3 },
  bugsByWeek: [
    { weekStart: '2026-11-23', staging: 6, production: 1 },
    { weekStart: '2026-11-30', staging: 3, production: 0 },
  ],
  features: [
    {
      featureId: FEATURE_A,
      title: 'Pembayaran QRIS',
      workspaceId: WS,
      workspaceName: 'Payment',
      stagingBugs: 9,
      productionBugs: 1,
      reopenedBugs: 2,
      status: 'active',
      currentStage: 'release',
      releasedAt: null,
    },
    {
      featureId: FEATURE_B,
      title: 'Top-up',
      workspaceId: WS,
      workspaceName: 'Payment',
      stagingBugs: 4,
      productionBugs: 0,
      reopenedBugs: 1,
      status: 'released',
      currentStage: null,
      releasedAt: '2026-10-24T03:00:00.000Z',
    },
  ],
});

describe('LeaderQualityBoardView (P10, AC-10.1, AC-10.2)', () => {
  it('shows the five team cards from the backend', () => {
    render(<LeaderQualityBoardView board={qualityBoard()} />);
    const card = (label: string) => screen.getByText(label, { selector: 'p' }).closest('div')!;
    expect(card('Bug di staging')).toHaveTextContent('22');
    expect(card('Bug di production')).toHaveTextContent('2lolos ke user');
    expect(card('Defect escape')).toHaveTextContent('8,3%2 dari 24 bug');
    expect(card('Reopen')).toHaveTextContent('9,1%');
    expect(card('Lulus sekali uji')).toHaveTextContent(
      '84%21 dari 25 Subtask tanpa revisi · 3 tanpa riwayat status',
    );
  });

  it('draws staging and production per week', () => {
    render(<LeaderQualityBoardView board={qualityBoard()} />);
    expect(
      screen.getByRole('img', { name: 'Minggu 23 Nov: 6 staging, 1 production' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Minggu 30 Nov: 3 staging, 0 production' }),
    ).toBeInTheDocument();
  });

  it('lists quality per Feature with its stage, never per person', () => {
    const onOpenFeature = vi.fn();
    render(<LeaderQualityBoardView board={qualityBoard()} onOpenFeature={onOpenFeature} />);
    const table = screen.getByRole('table');
    expect(within(table).queryByText(/developer|assignee/i)).toBeNull();
    const rows = within(table).getAllByRole('row');
    expect(rows[0]).toHaveTextContent('FeatureWorkspaceBug stagingBug productionReopenTahap');
    expect(rows[1]).toHaveTextContent('Pembayaran QRISPayment912Rilis');
    expect(rows[2]).toHaveTextContent('Top-upPayment401Dirilis 24 Okt');
    expect(screen.getByText(/bukan per orang — tidak ada peringkat individu/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pembayaran QRIS' }));
    expect(onOpenFeature).toHaveBeenCalledWith(FEATURE_A);
  });

  it('shows empty states and a dash when a rate has no data', () => {
    const board = qualityBoard();
    board.features = [];
    board.bugsByWeek = [{ weekStart: '2026-11-30', staging: 0, production: 0 }];
    board.firstPass = { count: 0, of: 0, percent: null, withoutHistory: 0 };
    render(<LeaderQualityBoardView board={board} />);
    expect(screen.getByText('Belum ada Feature dengan bug pada periode ini.')).toBeInTheDocument();
    expect(screen.getByText('Tidak ada bug yang dilaporkan pada periode ini.')).toBeInTheDocument();
    expect(screen.getByText('Lulus sekali uji').closest('div')).toHaveTextContent(
      '—Belum ada Subtask selesai pada periode ini',
    );
  });
});
