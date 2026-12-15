import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
