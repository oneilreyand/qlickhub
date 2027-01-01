import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubtaskReviewCard, type SubtaskReviewCardProps } from '../SubtaskReviewCard';

function setup(overrides: Partial<SubtaskReviewCardProps> = {}) {
  const props: SubtaskReviewCardProps = {
    status: 'in_review',
    canApprove: true,
    isSaving: false,
    onApprove: vi.fn(),
    onRequestChanges: vi.fn(),
    onReopen: vi.fn(),
    ...overrides,
  };
  render(<SubtaskReviewCard {...props} />);
  return props;
}

describe('SubtaskReviewCard (SUBTASK-PLANNER-REVIEW)', () => {
  it('approves only after a confirmation', () => {
    const props = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Setujui' }));
    expect(props.onApprove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, setujui' }));
    expect(props.onApprove).toHaveBeenCalledTimes(1);
  });

  it('asks for a note before returning the work', () => {
    const props = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Minta perbaikan' }));
    const send = screen.getByRole('button', { name: 'Kembalikan ke Developer' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Yang perlu diperbaiki/), { target: { value: '   ' } });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Yang perlu diperbaiki/), {
      target: { value: '  Spasi di depan NIK  ' },
    });
    fireEvent.click(send);
    expect(props.onRequestChanges).toHaveBeenCalledWith('Spasi di depan NIK');
  });

  it('tells a Planner who did the work that someone else must approve', () => {
    setup({ canApprove: false });
    expect(screen.queryByRole('button', { name: 'Setujui' })).not.toBeInTheDocument();
    expect(screen.getByText(/harus disetujui orang lain/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Minta perbaikan' })).toBeInTheDocument();
  });

  it.each(['done', 'canceled'] as const)('reopens a %s Subtask with a reason', (status) => {
    const props = setup({ status });
    expect(screen.queryByRole('button', { name: 'Setujui' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Buka kembali' }));
    const confirm = screen.getByRole('button', { name: 'Buka kembali Subtask' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Alasan dibuka kembali/), {
      target: { value: 'Ganti pelaksana' },
    });
    fireEvent.click(confirm);
    expect(props.onReopen).toHaveBeenCalledWith('Ganti pelaksana');
  });

  it('renders nothing while the work is still with the Developer', () => {
    setup({ status: 'in_progress' });
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
