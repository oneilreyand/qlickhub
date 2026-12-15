import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RemindPoBanner } from '../RemindPoBanner';

describe('RemindPoBanner (UXP-3, AC-6.1)', () => {
  it('reminds the PO once and then locks the button', async () => {
    const onRemind = vi.fn().mockResolvedValue({ success: true });
    render(<RemindPoBanner onRemind={onRemind} />);
    expect(
      screen.getByRole('region', { name: 'Brief Produk belum disetujui' }),
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ingatkan PO' }));
    });
    expect(onRemind).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('PO sudah diingatkan');
    expect(screen.getByRole('button', { name: 'Ingatkan PO' })).toBeDisabled();
  });

  it('shows the API message when the PO was already reminded today', async () => {
    const onRemind = vi
      .fn()
      .mockRejectedValue(new Error('Pengingat sudah dikirim dalam 24 jam terakhir.'));
    render(<RemindPoBanner onRemind={onRemind} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ingatkan PO' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Pengingat sudah dikirim dalam 24 jam terakhir.',
    );
    expect(screen.getByRole('button', { name: 'Ingatkan PO' })).toBeEnabled();
  });
});
