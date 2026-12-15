import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { WorkspaceItem } from '../../../../lib/api/workspaceService';
import { InviteMemberModal } from '../InviteMemberModal';
import { parseEmails } from '../memberAccessLabels';

const PAY = '40000000-0000-4000-8000-000000000000';
const MOB = '50000000-0000-4000-8000-000000000000';
const workspaces = [
  { id: PAY, name: 'Payment' },
  { id: MOB, name: 'Mobile App' },
] as unknown as WorkspaceItem[];

const renderModal = (props: Partial<React.ComponentProps<typeof InviteMemberModal>> = {}) => {
  const onSubmit = vi.fn().mockResolvedValue({ failedEmails: [] });
  render(
    <InviteMemberModal
      isOpen
      onClose={vi.fn()}
      workspaces={workspaces}
      isSubmitting={false}
      onSubmit={onSubmit}
      today="2026-12-07"
      {...props}
    />,
  );
  return { onSubmit };
};

describe('InviteMemberModal (MEMBER-ACCESS-HUB P7, desain 04)', () => {
  it('parses several emails, de-duplicates and flags invalid ones', () => {
    expect(parseEmails('a@x.id, B@x.id;a@x.id\nsalah')).toEqual({
      valid: ['a@x.id', 'b@x.id'],
      invalid: ['salah'],
    });
  });

  it('shows one card per Workspace with role and Developer specialties', () => {
    renderModal();
    expect(screen.getAllByText('Tidak dipilih')).toHaveLength(2);
    fireEvent.click(screen.getByLabelText('Payment'));
    fireEvent.change(screen.getByLabelText('Peran di Payment'), { target: { value: 'dev' } });
    const backend = screen.getByRole('button', { name: 'Backend' });
    expect(backend).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(backend);
    expect(backend).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText('Tidak dipilih')).toHaveLength(1);
  });

  it('offers Admin only in Workspaces the actor owns (AUTH-018)', () => {
    renderModal({ ownedWorkspaceIds: [PAY] });
    fireEvent.click(screen.getByLabelText('Payment'));
    fireEvent.click(screen.getByLabelText('Mobile App'));
    const optionsOf = (label: string) =>
      Array.from((screen.getByLabelText(label) as HTMLSelectElement).options).map((o) => o.value);
    expect(optionsOf('Peran di Payment')).toContain('admin');
    expect(optionsOf('Peran di Mobile App')).not.toContain('admin');
    expect(optionsOf('Peran di Mobile App')).toContain('qa');
  });

  it('submits every valid email with the assignments and the temporary end date', () => {
    const { onSubmit } = renderModal();
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'nadia@contoh.id, yoga@contoh.id' },
    });
    fireEvent.click(screen.getByLabelText('Payment'));
    fireEvent.change(screen.getByLabelText('Peran di Payment'), { target: { value: 'qa' } });
    fireEvent.click(screen.getByLabelText('Mobile App'));
    fireEvent.change(screen.getByLabelText('Peran di Mobile App'), { target: { value: 'po' } });
    expect(screen.getByLabelText('Berakhir')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Akses sementara'));
    fireEvent.change(screen.getByLabelText('Berakhir'), { target: { value: '2026-12-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim undangan (2 orang · 2 workspace)' }));
    expect(onSubmit).toHaveBeenCalledWith({
      emails: ['nadia@contoh.id', 'yoga@contoh.id'],
      assignments: [
        { workspaceId: PAY, role: 'qa', specialties: [] },
        { workspaceId: MOB, role: 'po', specialties: [] },
      ],
      expiresOn: '2026-12-31',
    });
  });

  it('blocks sending until the form is complete and rejects a past end date', () => {
    renderModal();
    const send = () => screen.getByRole('button', { name: /^Kirim undangan/ });
    expect(send()).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@x.id, salah' } });
    expect(screen.getByText(/Email tidak valid: salah/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@x.id' } });
    fireEvent.click(screen.getByLabelText('Payment'));
    expect(screen.getByText(/Pilih peran di setiap workspace/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Peran di Payment'), { target: { value: 'admin' } });
    expect(send()).toBeEnabled();
    fireEvent.click(screen.getByLabelText('Akses sementara'));
    fireEvent.change(screen.getByLabelText('Berakhir'), { target: { value: '2026-12-01' } });
    expect(screen.getByText(/tidak boleh sebelum hari ini/)).toBeInTheDocument();
    expect(send()).toBeDisabled();
  });

  it('preselects the only Workspace', () => {
    renderModal({ workspaces: [workspaces[0]!] });
    expect(screen.getByLabelText('Payment')).toBeChecked();
  });
});
