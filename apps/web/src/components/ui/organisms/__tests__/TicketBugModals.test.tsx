import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LinkTicketBugModal } from '../LinkTicketBugModal';
import { TicketToBugModal } from '../TicketToBugModal';

describe('TicketToBugModal (USER-TICKETS AC-5.1)', () => {
  const props = {
    isOpen: true,
    ticket: { title: 'Saldo tidak muncul', severity: 'high' as const },
    features: [{ id: '11111111-1111-4111-8111-111111111111', label: 'Top up' }],
    developers: [{ id: '22222222-2222-4222-8222-222222222222', label: 'Dewi Dev' }],
    isSaving: false,
    onClose: vi.fn(),
  };

  it('defaults to the production fixes Feature, the ticket title and severity, and asks for a Developer', () => {
    const onSubmit = vi.fn();
    render(<TicketToBugModal {...props} onSubmit={onSubmit} />);
    expect(screen.getByLabelText('Feature')).toHaveValue('production_fixes');
    expect(screen.getByLabelText('Judul bug')).toHaveValue('Saldo tidak muncul');
    expect(screen.getByLabelText('Severity')).toHaveValue('high');

    fireEvent.click(screen.getByRole('button', { name: 'Buat bug' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Pilih Developer', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Pilih scope', { selector: 'p' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Developer'), {
      target: { value: '22222222-2222-4222-8222-222222222222' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buat bug' }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Scope rilis'), { target: { value: 'in_scope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buat bug' }));
    expect(onSubmit).toHaveBeenCalledWith({
      useProductionFixes: true,
      severity: 'high',
      scope: 'in_scope',
      assigneeId: '22222222-2222-4222-8222-222222222222',
      title: 'Saldo tidak muncul',
    });
  });

  it('sends the chosen Feature instead of the production fixes Feature', () => {
    const onSubmit = vi.fn();
    render(<TicketToBugModal {...props} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Feature'), {
      target: { value: '11111111-1111-4111-8111-111111111111' },
    });
    fireEvent.change(screen.getByLabelText('Developer'), {
      target: { value: '22222222-2222-4222-8222-222222222222' },
    });
    fireEvent.change(screen.getByLabelText('Scope rilis'), { target: { value: 'out_of_scope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buat bug' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ featureTaskId: '11111111-1111-4111-8111-111111111111' }),
    );
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('useProductionFixes');
  });
});

describe('LinkTicketBugModal (USER-TICKETS AC-5.2)', () => {
  it('asks for a Bug, then sends it', () => {
    const onSubmit = vi.fn();
    render(
      <LinkTicketBugModal
        isOpen
        bugs={[{ id: 'b1', label: 'Saldo tidak bertambah · Terbuka' }]}
        isSaving={false}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Gabungkan' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Pilih bug', { selector: 'p' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Bug'), { target: { value: 'b1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gabungkan' }));
    expect(onSubmit).toHaveBeenCalledWith('b1');
  });

  it('says when there is no Bug to link', () => {
    render(
      <LinkTicketBugModal isOpen bugs={[]} isSaving={false} onClose={vi.fn()} onSubmit={vi.fn()} />,
    );
    expect(screen.getByText(/Belum ada bug terbuka/)).toBeInTheDocument();
  });
});
