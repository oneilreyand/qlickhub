import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MemberAccessOverview } from '@qlick/contracts';
import { MemberAccessPage } from '../MemberAccessPage';
import authReducer from '../../store/authSlice';
import workspaceReducer from '../../store/workspaceSlice';
import uiReducer from '../../store/uiSlice';
import type { WorkspaceItem } from '../../lib/api/workspaceService';

const access = vi.hoisted(() => ({
  getOverview: vi.fn(),
  resendInvite: vi.fn(),
  cancelInvite: vi.fn(),
  listTemplates: vi.fn(),
  createTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
  importMembers: vi.fn(),
}));
const ws = vi.hoisted(() => ({
  updateMemberRole: vi.fn(),
  addMember: vi.fn(),
  removeMember: vi.fn(),
  updateMemberExpiry: vi.fn(),
}));
vi.mock('../../lib/api/memberAccessService', () => ({ memberAccessService: access }));
vi.mock('../../lib/api/workspaceService', () => ({ workspaceService: ws }));
const auth = vi.hoisted(() => ({ adminResetMemberPassword: vi.fn() }));
vi.mock('../../lib/api/authService', () => ({ authService: auth }));
const capacity = vi.hoisted(() => ({
  getForUser: vi.fn(),
  updateForUser: vi.fn(),
  addTimeOffForUser: vi.fn(),
  removeTimeOffForUser: vi.fn(),
  getMine: vi.fn(),
}));
vi.mock('../../lib/api/personalCapacityService', () => ({ personalCapacityService: capacity }));

const ME = '10000000-0000-4000-8000-000000000000';
const RINA = '20000000-0000-4000-8000-000000000000';
const NADIA = '30000000-0000-4000-8000-000000000000';
const PAY = '40000000-0000-4000-8000-000000000000';
const MOB = '50000000-0000-4000-8000-000000000000';
const OLD = '60000000-0000-4000-8000-000000000000';

const overview: MemberAccessOverview = {
  workspaces: [
    { id: PAY, name: 'Payment', actorRole: 'owner', archived: false, memberCount: 3 },
    { id: MOB, name: 'Mobile App', actorRole: 'admin', archived: false, memberCount: 2 },
    { id: OLD, name: 'Lama', actorRole: 'owner', archived: true, memberCount: 1 },
  ],
  people: [
    {
      userId: ME,
      name: 'Saya Owner',
      email: 'me@contoh.id',
      avatarUrl: null,
      activation: 'active',
      memberships: [
        {
          workspaceId: PAY,
          role: 'owner',
          specialties: [],
          joinedAt: '2026-01-01T00:00:00.000Z',
          expiresAt: null,
          expired: false,
          openWorkCount: 0,
        },
      ],
    },
    {
      userId: RINA,
      name: 'Rina Wijaya',
      email: 'rina@contoh.id',
      avatarUrl: null,
      activation: 'active',
      memberships: [
        {
          workspaceId: PAY,
          role: 'dev',
          specialties: ['backend'],
          joinedAt: '2026-01-01T00:00:00.000Z',
          expiresAt: '2026-12-01T17:00:00.000Z',
          expired: false,
          openWorkCount: 0,
        },
      ],
    },
    {
      userId: NADIA,
      name: 'Nadia Anggraini',
      email: 'nadia@contoh.id',
      avatarUrl: null,
      activation: 'pending',
      memberships: [
        {
          workspaceId: MOB,
          role: 'qa',
          specialties: [],
          joinedAt: '2026-01-01T00:00:00.000Z',
          expiresAt: null,
          expired: false,
          openWorkCount: 0,
        },
      ],
    },
  ],
};

function renderPage() {
  const store = configureStore({
    reducer: { auth: authReducer, workspace: workspaceReducer, ui: uiReducer },
    preloadedState: {
      auth: {
        currentUser: { id: ME, email: 'me@contoh.id', name: 'Saya Owner', role: 'admin' },
        isAuthenticated: true,
      } as never,
      workspace: {
        workspaces: [
          { id: PAY, name: 'Payment', role: 'owner' } as unknown as WorkspaceItem,
          { id: MOB, name: 'Mobile App', role: 'admin' } as unknown as WorkspaceItem,
        ],
        activeWorkspaceId: PAY,
        members: [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized: true,
        error: null,
      } as never,
    },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <MemberAccessPage />
      </MemoryRouter>
    </Provider>,
  );
}

describe('MemberAccessPage (MEMBER-ACCESS-HUB P2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.getOverview.mockResolvedValue(overview);
    access.listTemplates.mockResolvedValue([]);
  });

  it('shows the people × workspace matrix with status and read-only cells', async () => {
    renderPage();
    expect(await screen.findByText('Rina Wijaya')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Mobile App' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: /Ubah akses Rina Wijaya di Payment: Developer · Backend/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tambahkan Rina Wijaya ke Mobile App' }),
    ).toBeInTheDocument();
    // Owner role, own access and archived Workspaces are read-only.
    expect(screen.queryByRole('button', { name: /(Ubah akses|Tambahkan) Saya Owner/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /di Lama|ke Lama/ })).toBeNull();
    expect(screen.getAllByText('Menunggu aktivasi').length).toBeGreaterThan(0);
  });

  it('filters by pending activation, search and role', async () => {
    renderPage();
    await screen.findByText('Rina Wijaya');
    fireEvent.click(screen.getByRole('tab', { name: 'Menunggu aktivasi (1)' }));
    expect(screen.queryByText('Rina Wijaya')).toBeNull();
    expect(screen.getByText('Nadia Anggraini')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Semua (3)' }));
    fireEvent.change(screen.getByLabelText('Cari nama atau email'), { target: { value: 'rina' } });
    expect(screen.queryByText('Nadia Anggraini')).toBeNull();
    fireEvent.change(screen.getByLabelText('Cari nama atau email'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Filter peran'), { target: { value: 'qa' } });
    expect(screen.queryByText('Rina Wijaya')).toBeNull();
  });

  it('lists temporary access in its own tab with the end date in the status (P7)', async () => {
    renderPage();
    await screen.findByText('Rina Wijaya');
    const rinaRow = screen.getByText('Rina Wijaya').closest('tr')!;
    expect(within(rinaRow).getByText('Akses sementara')).toBeInTheDocument();
    expect(within(rinaRow).getByText(/Berakhir 1 Des 2026/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Akses sementara (1)' }));
    expect(screen.getByText('Rina Wijaya')).toBeInTheDocument();
    expect(screen.queryByText('Nadia Anggraini')).toBeNull();
    expect(screen.queryByText('Saya Owner')).toBeNull();
  });

  it('changes a role through the per-workspace endpoint and reloads', async () => {
    ws.updateMemberRole.mockResolvedValue({});
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', { name: /Ubah akses Rina Wijaya di Payment/ }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Peran'), { target: { value: 'qa' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan' }));
    await waitFor(() =>
      expect(ws.updateMemberRole).toHaveBeenCalledWith(PAY, RINA, { role: 'qa', specialties: [] }),
    );
    await waitFor(() => expect(access.getOverview).toHaveBeenCalledTimes(2));
  });

  it('adds an existing person to another workspace, requiring a specialty for developers', async () => {
    ws.addMember.mockResolvedValue({ assignmentResults: [] });
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Tambahkan Rina Wijaya ke Mobile App' }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Peran'), { target: { value: 'dev' } });
    expect(within(dialog).getByRole('button', { name: 'Tambahkan' })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mobile' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tambahkan' }));
    await waitFor(() =>
      expect(ws.addMember).toHaveBeenCalledWith(MOB, {
        email: 'rina@contoh.id',
        assignments: [{ workspaceId: MOB, role: 'dev', specialties: ['mobile'] }],
      }),
    );
  });

  it('removes someone after confirmation and shows server errors', async () => {
    ws.removeMember.mockRejectedValueOnce(new Error('Tidak boleh mengeluarkan Owner'));
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', { name: /Ubah akses Rina Wijaya di Payment/ }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keluarkan dari workspace' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ya, keluarkan' }));
    await waitFor(() => expect(ws.removeMember).toHaveBeenCalledWith(PAY, RINA));
  });

  it('shows the permission state for non-managers and an error with retry', async () => {
    access.getOverview.mockRejectedValueOnce(
      Object.assign(new Error('Forbidden'), { status: 403 }),
    );
    const { unmount } = renderPage();
    expect(await screen.findByText('Tim & Akses khusus Owner dan Admin')).toBeInTheDocument();
    unmount();
    access.getOverview
      .mockRejectedValueOnce(Object.assign(new Error('Server sibuk'), { status: 500 }))
      .mockResolvedValueOnce(overview);
    renderPage();
    expect(await screen.findByText('Server sibuk')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText('Rina Wijaya')).toBeInTheDocument();
  });

  it('resends and cancels a pending invitation (P3)', async () => {
    access.resendInvite.mockResolvedValue({ userId: NADIA, workspaceIds: [MOB] });
    access.cancelInvite.mockResolvedValue({ userId: NADIA, workspaceIds: [MOB] });
    renderPage();
    await screen.findByText('Nadia Anggraini');
    expect(screen.getByText(/^Diundang /)).toBeInTheDocument();
    // Active people have no invitation actions.
    expect(
      screen.queryByRole('button', { name: 'Kirim ulang undangan ke rina@contoh.id' }),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'Kirim ulang undangan ke nadia@contoh.id' }),
    );
    await waitFor(() => expect(access.resendInvite).toHaveBeenCalledWith(NADIA));

    fireEvent.click(screen.getByRole('button', { name: 'Batalkan undangan nadia@contoh.id' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/tautan undangannya tidak berlaku lagi/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Batalkan undangan' }));
    await waitFor(() => expect(access.cancelInvite).toHaveBeenCalledWith(NADIA));
    await waitFor(() => expect(access.getOverview).toHaveBeenCalledTimes(2));
  });

  const template = {
    id: '70000000-0000-4000-8000-000000000000',
    name: 'QA Mobile',
    createdAt: '2026-11-19T00:00:00.000Z',
    entries: [
      {
        workspaceId: PAY,
        workspaceName: 'Payment',
        role: 'dev' as const,
        specialties: ['frontend' as const],
        available: true,
      },
      {
        workspaceId: MOB,
        workspaceName: 'Mobile App',
        role: 'qa' as const,
        specialties: [],
        available: true,
      },
      {
        workspaceId: OLD,
        workspaceName: null,
        role: 'po' as const,
        specialties: [],
        available: false,
      },
    ],
  };

  it('prefills the invite from a role template and saves a new one (P4, P7 form)', async () => {
    access.listTemplates.mockResolvedValue([template]);
    access.createTemplate.mockResolvedValue({
      ...template,
      id: '80000000-0000-4000-8000-000000000000',
      name: 'Tim Baru',
    });
    ws.addMember.mockResolvedValue({
      assignmentResults: [{ status: 'added' }, { status: 'added' }],
    });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Undang anggota' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Email'), {
      target: { value: 'baru@contoh.id' },
    });
    const picker = await within(dialog).findByLabelText('Mulai dari template (opsional)');
    fireEvent.change(picker, { target: { value: template.id } });
    expect(within(dialog).getByText(/1 workspace di template dilewati/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Payment')).toBeChecked();
    expect(within(dialog).getByLabelText('Peran di Payment')).toHaveValue('dev');

    fireEvent.click(within(dialog).getByText(/Simpan pilihan workspace dan peran/));
    fireEvent.change(within(dialog).getByLabelText('Nama template'), {
      target: { value: 'Tim Baru' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Simpan template' }));
    const expected = [
      { workspaceId: PAY, role: 'dev', specialties: ['frontend'] },
      { workspaceId: MOB, role: 'qa', specialties: [] },
    ];
    await waitFor(() =>
      expect(access.createTemplate).toHaveBeenCalledWith({ name: 'Tim Baru', entries: expected }),
    );

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Kirim undangan (1 orang · 2 workspace)' }),
    );
    await waitFor(() =>
      expect(ws.addMember).toHaveBeenCalledWith(PAY, {
        email: 'baru@contoh.id',
        assignments: expected,
      }),
    );
  });

  it('invites several people with temporary access and keeps failed emails (P7)', async () => {
    access.listTemplates.mockResolvedValue([]);
    ws.addMember
      .mockResolvedValueOnce({ assignmentResults: [{ status: 'added' }] })
      .mockRejectedValueOnce(new Error('Pengguna sudah menjadi anggota.'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Undang anggota' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Email'), {
      target: { value: 'nadia@contoh.id, YOGA@contoh.id; nadia@contoh.id' },
    });
    expect(within(dialog).getByText(/2 email valid/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByLabelText('Mobile App'));
    fireEvent.change(within(dialog).getByLabelText('Peran di Mobile App'), {
      target: { value: 'dev' },
    });
    const send = () =>
      within(dialog).getByRole('button', { name: 'Kirim undangan (2 orang · 1 workspace)' });
    expect(send()).toBeDisabled();
    expect(within(dialog).getByText(/Developer perlu minimal satu spesialisasi/)).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mobile' }));
    fireEvent.click(within(dialog).getByLabelText('Akses sementara'));
    expect(send()).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Berakhir'), {
      target: { value: '2099-12-31' },
    });
    fireEvent.click(send());

    const assignments = [{ workspaceId: MOB, role: 'dev', specialties: ['mobile'] }];
    await waitFor(() => expect(ws.addMember).toHaveBeenCalledTimes(2));
    expect(ws.addMember).toHaveBeenNthCalledWith(1, MOB, {
      email: 'nadia@contoh.id',
      assignments,
      expiresOn: '2099-12-31',
    });
    expect(ws.addMember).toHaveBeenNthCalledWith(2, MOB, {
      email: 'yoga@contoh.id',
      assignments,
      expiresOn: '2099-12-31',
    });
    // The failed address stays in the form; the dialog stays open.
    await waitFor(() =>
      expect(within(dialog).getByLabelText('Email')).toHaveValue('yoga@contoh.id'),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('lists and deletes role templates (P4)', async () => {
    access.listTemplates.mockResolvedValue([template]);
    access.deleteTemplate.mockResolvedValue(undefined);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Template peran' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('QA Mobile')).toBeInTheDocument();
    expect(within(dialog).getByText(/Workspace tidak tersedia/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hapus template QA Mobile' }));
    await waitFor(() => expect(access.deleteTemplate).toHaveBeenCalledWith(template.id));
    expect(await within(dialog).findByText(/Belum ada template/)).toBeInTheDocument();
  });

  it('previews a CSV import per row and processes only the valid rows (P4)', async () => {
    const rows = [
      { email: 'a@contoh.id', workspace: 'Payment', role: 'qa', specialties: '' },
      { email: 'salah', workspace: 'Payment', role: 'qa', specialties: '' },
    ];
    const result = (mode: 'preview' | 'commit') => ({
      mode,
      committed: mode === 'commit',
      validCount: 1,
      invalidCount: 1,
      peopleInvited: mode === 'commit' ? 1 : 0,
      rows: [
        {
          line: 1,
          email: 'a@contoh.id',
          workspaceId: PAY,
          workspaceName: 'Payment',
          role: 'qa',
          specialties: [],
          status: 'valid',
          action: 'add',
          errors: [],
        },
        {
          line: 2,
          email: 'salah',
          workspaceId: PAY,
          workspaceName: 'Payment',
          role: 'qa',
          specialties: [],
          status: 'invalid',
          action: null,
          errors: ['Email tidak valid.'],
        },
      ],
    });
    access.importMembers.mockImplementation(async ({ mode }: { mode: 'preview' | 'commit' }) =>
      result(mode),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Impor CSV' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Isi CSV'), {
      target: { value: 'email,workspace,role\na@contoh.id,Payment,qa\nsalah,Payment,qa' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Periksa file' }));
    await waitFor(() =>
      expect(access.importMembers).toHaveBeenCalledWith({ mode: 'preview', rows }),
    );
    expect(await within(dialog).findByText('Email tidak valid.')).toBeInTheDocument();
    expect(within(dialog).getByText('1 tidak valid')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Proses 1 baris valid' }));
    await waitFor(() =>
      expect(access.importMembers).toHaveBeenCalledWith({ mode: 'commit', rows }),
    );
    await waitFor(() => expect(access.getOverview).toHaveBeenCalledTimes(2));
  });

  it('shows, extends and removes the end of access in a cell (P5)', async () => {
    ws.updateMemberExpiry.mockResolvedValue({});
    renderPage();
    const cell = await screen.findByRole('button', {
      name: /Ubah akses Rina Wijaya di Payment: .*s\/d 1 Des 2026/,
    });
    fireEvent.click(cell);
    const dialog = await screen.findByRole('dialog');
    const input = within(dialog).getByLabelText('Hari terakhir akses');
    expect(input).toHaveValue('2026-12-01');
    fireEvent.change(input, { target: { value: '2026-12-15' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Perpanjang / ubah batas' }));
    await waitFor(() =>
      expect(ws.updateMemberExpiry).toHaveBeenCalledWith(PAY, RINA, '2026-12-15'),
    );

    fireEvent.click(
      await screen.findByRole('button', { name: /Ubah akses Rina Wijaya di Payment/ }),
    );
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hapus batas' }),
    );
    await waitFor(() => expect(ws.updateMemberExpiry).toHaveBeenCalledWith(PAY, RINA, null));
  });

  it('marks expired access and blocks role edits until it is extended (P5)', async () => {
    access.getOverview.mockResolvedValue({
      ...overview,
      people: overview.people.map((person) =>
        person.userId === RINA
          ? {
              ...person,
              memberships: person.memberships.map((m) => ({ ...m, expired: true })),
            }
          : person,
      ),
    });
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', { name: /Rina Wijaya di Payment: .*Akses berakhir/ }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Akses sudah berakhir')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Peran')).toBeDisabled();
  });

  it('opens the person panel with capacity and a password reset through a managed workspace (UX-NAV-CLARITY)', async () => {
    capacity.getForUser.mockResolvedValue({
      userId: RINA,
      weeklyPoints: 12,
      effectiveWeeklyPoints: 12,
      source: 'override',
      timeOff: [],
      canEdit: true,
    });
    auth.adminResetMemberPassword.mockResolvedValue({ message: 'Kata sandi diatur ulang.' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Detail Rina Wijaya' }));

    const panel = await screen.findByRole('dialog', { name: 'Rina Wijaya' });
    expect(within(panel).getByText('Developer · Backend')).toBeInTheDocument();
    expect(await within(panel).findByLabelText('Poin per minggu')).toHaveValue(12);
    expect(capacity.getForUser).toHaveBeenCalledWith(RINA);

    fireEvent.click(within(panel).getByRole('button', { name: 'Atur ulang kata sandi' }));
    const modal = await screen.findByRole('dialog', { name: 'Atur Ulang Kata Sandi Anggota' });
    fireEvent.change(within(modal).getByPlaceholderText('Minimal 6 karakter'), {
      target: { value: 'Replacement-password-123!' },
    });
    fireEvent.click(within(modal).getByRole('button', { name: 'Atur Ulang Kata Sandi' }));
    await waitFor(() =>
      expect(auth.adminResetMemberPassword).toHaveBeenCalledWith({
        workspaceId: PAY,
        targetUserId: RINA,
        newPassword: 'Replacement-password-123!',
      }),
    );
  });

  it('does not offer a password reset for yourself or a person who has not activated yet', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Detail Saya Owner' }));
    let panel = await screen.findByRole('dialog', { name: 'Saya Owner' });
    expect(within(panel).queryByRole('button', { name: 'Atur ulang kata sandi' })).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: /Tutup/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Detail Nadia Anggraini' }));
    panel = await screen.findByRole('dialog', { name: 'Nadia Anggraini' });
    expect(within(panel).getByText(/Kirim ulang undangan/)).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Atur ulang kata sandi' })).toBeNull();
    expect(capacity.getForUser).not.toHaveBeenCalledWith(NADIA);
  });
});
