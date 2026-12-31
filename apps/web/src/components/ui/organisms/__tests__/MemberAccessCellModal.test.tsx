import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemberAccessCellModal } from '../MemberAccessCellModal';

const base = {
  isOpen: true,
  personName: 'Rina',
  workspaceName: 'Payment',
  isSaving: false,
  onClose: vi.fn(),
  onSave: vi.fn(),
  onRemove: vi.fn(),
};

const roleOptions = () =>
  Array.from((screen.getByLabelText('Peran') as HTMLSelectElement).options).map((o) => o.value);

describe('MemberAccessCellModal owner-only Admin (AUTH-018)', () => {
  it('shows an Admin read-only to an actor who is only Admin', () => {
    render(
      <MemberAccessCellModal
        {...base}
        current={{ role: 'admin', specialties: [] }}
        canManageAdmin={false}
      />,
    );
    expect(screen.getByText('Hanya Owner yang bisa mengubah Admin')).toBeInTheDocument();
    expect(screen.getByLabelText('Peran')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Keluarkan dari workspace' })).toBeNull();
  });

  it('does not offer the Admin role to an actor who is only Admin', () => {
    render(
      <MemberAccessCellModal
        {...base}
        current={{ role: 'qa', specialties: [] }}
        canManageAdmin={false}
      />,
    );
    expect(roleOptions()).not.toContain('admin');
    expect(screen.getByLabelText('Peran')).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Keluarkan dari workspace' })).toBeInTheDocument();
  });

  it('keeps Admin available to the Owner', () => {
    render(<MemberAccessCellModal {...base} current={{ role: 'admin', specialties: [] }} />);
    expect(roleOptions()).toContain('admin');
    expect(screen.getByLabelText('Peran')).not.toBeDisabled();
    expect(screen.queryByText('Hanya Owner yang bisa mengubah Admin')).toBeNull();
  });
});

describe('MemberAccessCellModal open work (K12, AUTH-022)', () => {
  const change = (openWorkCount: number) => {
    render(
      <MemberAccessCellModal
        {...base}
        current={{ role: 'qa', specialties: [] }}
        openWorkCount={openWorkCount}
        expiry={{ expiresAt: null, expired: false }}
        canSetExpiry
        onSaveExpiry={vi.fn()}
      />,
    );
  };

  it('holds a role change while the person still has work, and says how much', () => {
    change(3);
    expect(screen.queryByText('Alihkan kerjaannya dulu')).toBeNull();
    fireEvent.change(screen.getByLabelText('Peran'), { target: { value: 'support' } });
    expect(screen.getByText('Alihkan kerjaannya dulu')).toBeInTheDocument();
    expect(screen.getByText(/masih memegang 3 kerjaan di Payment/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });

  it('allows a role change when no work is open', () => {
    change(0);
    fireEvent.change(screen.getByLabelText('Peran'), { target: { value: 'support' } });
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeEnabled();
  });

  it('warns about open work but still allows an end date', () => {
    change(2);
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.change(screen.getByLabelText('Hari terakhir akses'), {
      target: { value: '2027-01-31' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('masih memegang 2 kerjaan');
    expect(screen.getByRole('button', { name: 'Simpan batas' })).toBeEnabled();
  });
});
