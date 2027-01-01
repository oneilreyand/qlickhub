import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ParentTaskDeliveryTrace, Task, TaskComment } from '@qlick/contracts';
import { SubtaskWorkView, type SubtaskWorkViewProps } from '../SubtaskWorkView';

const base = {
  workspaceId: 'w1',
  priority: 'medium',
  reporterId: 'u0',
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
} as const;

const parent = { ...base, id: 'f1', title: 'Checkout', status: 'in_progress' } as Task;
const subtask = {
  ...base,
  id: 's1',
  parentTaskId: 'f1',
  deliveryArea: 'frontend',
  title: 'Form pembayaran',
  description: 'Buat form pembayaran',
  status: 'in_progress',
} as Task;

const trace = {
  requirements: [
    {
      requirement: { id: 'r1', code: 'REQ-1' },
      acceptanceCriteria: [
        { id: 'a1', code: 'AC-1', text: 'Form tampil' },
        { id: 'a2', code: 'AC-2', text: 'Validasi jalan' },
      ],
      implementingSubtasks: [{ id: 's1' }],
    },
    {
      requirement: { id: 'r2', code: 'REQ-2' },
      acceptanceCriteria: [{ id: 'a3', code: 'AC-1', text: 'Bukan milik subtask ini' }],
      implementingSubtasks: [{ id: 'other' }],
    },
  ],
} as unknown as ParentTaskDeliveryTrace;

function setup(overrides: Partial<SubtaskWorkViewProps> = {}) {
  const props: SubtaskWorkViewProps = {
    subtask,
    parentTask: parent,
    trace,
    comments: [],
    canChangeStatus: true,
    isUpdatingStatus: false,
    onBack: vi.fn(),
    onOpenFeature: vi.fn(),
    onStart: vi.fn(),
    onSendToQa: vi.fn(),
    onPostComment: vi.fn().mockResolvedValue(undefined),
    onToggleCriterion: vi.fn(),
    ...overrides,
  };
  render(<SubtaskWorkView {...props} />);
  return props;
}

describe('SubtaskWorkView', () => {
  it('shows only the criteria of requirements this subtask implements', () => {
    setup();
    expect(screen.getByText('Form tampil')).toBeInTheDocument();
    expect(screen.getByText('Validasi jalan')).toBeInTheDocument();
    expect(screen.queryByText('Bukan milik subtask ini')).not.toBeInTheDocument();
  });

  const check = (id: string, name = 'Bima') => ({
    acceptanceCriterionId: id,
    checkedBy: 'u1',
    checkedByName: name,
    checkedAt: '2026-10-28T01:00:00.000Z',
  });

  it('disables Kirim ke QA until every criterion is checked (checks come from the server)', () => {
    const props = setup({ canCheckCriteria: true, acceptanceChecks: [check('a1')] });
    const send = screen.getByRole('button', { name: 'Kirim ke QA' });
    expect(send).toBeDisabled();
    // DEV-FLOW-HANDOFF-UI: alasan nonaktif ada di kartu "Serahkan ke QA" dan menautkan daftar kriteria.
    expect(
      screen.getByText(/Tombol aktif setelah semua "Selesai jika" dicentang/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1 dari 2, buka daftar' })).toBeInTheDocument();
    expect(screen.getByText('Dicek oleh Bima')).toBeInTheDocument();

    const boxes = screen.getAllByRole('checkbox');
    expect(boxes[0]).toBeChecked();
    fireEvent.click(boxes[1]);
    expect(props.onToggleCriterion).toHaveBeenCalledWith('a2', true);
    fireEvent.click(boxes[0]);
    expect(props.onToggleCriterion).toHaveBeenCalledWith('a1', false);
  });

  it('enables Kirim ke QA when every criterion is already checked', () => {
    const props = setup({
      canCheckCriteria: true,
      acceptanceChecks: [check('a1'), check('a2')],
    });
    const send = screen.getByRole('button', { name: 'Kirim ke QA' });
    expect(send).toBeEnabled();
    expect(screen.getByText('Semua "Selesai jika" sudah dicentang (2/2).')).toBeInTheDocument();
    fireEvent.click(send);
    expect(props.onSendToQa).toHaveBeenCalledTimes(1);
  });

  it('sends the optional handoff message to QA together with Kirim ke QA', () => {
    const props = setup({
      canCheckCriteria: true,
      acceptanceChecks: [check('a1'), check('a2')],
    });
    // Catatan untuk QA tetap opsional dan dilipat di balik tautan (D1).
    fireEvent.click(screen.getByRole('button', { name: '+ Tambah catatan untuk QA (opsional)' }));
    fireEvent.change(screen.getByLabelText('Catatan untuk QA (opsional)'), {
      target: { value: '  Cek jejak audit pemulihan.  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ke QA' }));
    expect(props.onSendToQa).toHaveBeenCalledWith('Cek jejak audit pemulihan.');
  });

  it('sends without a message when the note is left empty', () => {
    const props = setup({
      canCheckCriteria: true,
      acceptanceChecks: [check('a1'), check('a2')],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ke QA' }));
    expect(props.onSendToQa).toHaveBeenCalledWith(undefined);
  });

  it('shows checks read-only for someone who cannot check criteria', () => {
    setup({ canCheckCriteria: false, acceptanceChecks: [check('a1')] });
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes[0]).toBeChecked();
    boxes.forEach((box) => expect(box).toBeDisabled());
  });

  it('shows why checks are locked during QA review (UXP-5, F14)', () => {
    setup({
      canCheckCriteria: false,
      criteriaLockedReason: 'Terkunci selama review QA.',
      acceptanceChecks: [check('a1')],
    });
    expect(screen.getByText(/Terkunci selama review QA\./)).toBeInTheDocument();
    screen.getAllByRole('checkbox').forEach((box) => expect(box).toBeDisabled());
  });

  it('offers Mulai dikerjakan for a todo subtask', () => {
    const props = setup({ subtask: { ...subtask, status: 'todo' } });
    expect(screen.queryByRole('button', { name: 'Kirim ke QA' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mulai dikerjakan' }));
    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it('is read-only for someone who cannot change status', () => {
    setup({ canChangeStatus: false });
    expect(screen.queryByRole('button', { name: 'Kirim ke QA' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mulai dikerjakan' })).not.toBeInTheDocument();
  });

  it('shows the QA revision note on top when the subtask was sent back (UXP-1)', () => {
    setup({
      subtask: {
        ...subtask,
        status: 'changes_requested',
        reviewedBy: 'qa-1',
        reviewNotes: 'Validasi NIK belum menolak spasi di depan.',
      } as Task,
      resolveMemberName: (id) => (id === 'qa-1' ? 'Tono QA' : undefined),
    });
    const banner = screen.getByRole('region', { name: 'Tono QA meminta perbaikan' });
    expect(
      within(banner).getByText('Validasi NIK belum menolak spasi di depan.'),
    ).toBeInTheDocument();
    const current = within(screen.getByRole('list', { name: 'Status subtask' }))
      .getByText('Perlu perbaikan')
      .closest('li');
    expect(current).toHaveAttribute('aria-current', 'step');
    expect(
      within(screen.getByRole('complementary', { name: 'Info subtask' })).getByText(
        'Perlu perbaikan',
      ),
    ).toBeInTheDocument();
    // FLOW-001: the server takes returned work back to review only after the fix was started.
    expect(screen.queryByRole('button', { name: 'Kirim ulang ke QA' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mulai perbaikan' })).toBeInTheDocument();
  });

  it('keeps the revision note and offers Kirim ulang once the fix is started (RFA-191)', () => {
    const props = setup({
      subtask: { ...subtask, reviewNotes: 'Validasi NIK belum menolak spasi.' } as Task,
      acceptanceChecks: [check('a1'), check('a2')],
    });
    const note = screen.getByRole('region', { name: 'Catatan peninjau' });
    expect(within(note).getByText('Validasi NIK belum menolak spasi.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ulang ke QA' }));
    expect(props.onSendToQa).toHaveBeenCalledTimes(1);
  });

  it('asks to use the discussion when QA sent it back without a note', () => {
    setup({ subtask: { ...subtask, status: 'changes_requested', reviewNotes: null } as Task });
    const banner = screen.getByRole('region', { name: 'QA meminta perbaikan' });
    expect(within(banner).getByText(/Belum ada catatan tertulis/)).toBeInTheDocument();
  });

  it('shows no revision note while the subtask is simply in progress', () => {
    setup();
    expect(screen.queryByRole('region', { name: /meminta perbaikan/ })).not.toBeInTheDocument();
  });

  it('marks the current step in the status strip', () => {
    setup();
    const current = within(screen.getByRole('list', { name: 'Status subtask' }))
      .getByText('Dikerjakan')
      .closest('li');
    expect(current).toHaveAttribute('aria-current', 'step');
    // Tiap tahap menyebut pelakunya; Selesai diberikan QA, bukan Developer (DF-1).
    expect(current).toHaveTextContent('Developer · sekarang');
    expect(screen.getByText('disetujui QA')).toBeInTheDocument();
    expect(screen.getByText(/Langkah berikutnya:/).closest('p')).toHaveTextContent(
      'Status Selesai diberikan QA setelah review',
    );
  });

  it('shows who reviews once the subtask is in QA review', () => {
    setup({
      subtask: { ...subtask, status: 'in_review' } as Task,
      qaReviewerNames: ['Rina QA'],
    });
    expect(screen.getByRole('heading', { name: 'Menunggu review QA' })).toBeInTheDocument();
    expect(screen.getByText('Rina QA')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kirim ke QA' })).not.toBeInTheDocument();
  });

  it('asks a Planner to confirm before sending on behalf of the Developer (D2)', () => {
    const props = setup({
      canCheckCriteria: true,
      acceptanceChecks: [check('a1'), check('a2')],
      isActorAssignee: false,
      assigneeName: 'Bima',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ke QA atas nama Bima' }));
    expect(props.onSendToQa).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Subtask ini milik Bima');
    fireEvent.click(screen.getByRole('button', { name: 'Ya, kirim' }));
    expect(props.onSendToQa).toHaveBeenCalledWith(undefined);
  });

  // UXP-1: Diskusi memakai SubtaskCommentBox bersama (balas, mention, edit, hapus) seperti di
  // panel subtask; nama penulis datang dari authorName atau daftar anggota Workspace.
  it('renders comments through the shared discussion box and posts a message', async () => {
    const comments = [
      { id: 'c1', authorId: 'u9', body: 'Sudah dicek ya', createdAt: '2026-10-02T00:00:00.000Z' },
    ] as unknown as TaskComment[];
    const props = setup({
      comments,
      members: [{ userId: 'u9', role: 'qa', user: { name: 'Sari' } }],
    });
    expect(screen.getByText('Sudah dicek ya')).toBeInTheDocument();
    expect(screen.getAllByText('Sari').length).toBeGreaterThan(0);

    const input = screen.getByPlaceholderText(/Tulis pesan untuk tim/i);
    fireEvent.change(input, { target: { value: 'Siap' } });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    });
    await waitFor(() => expect(props.onPostComment).toHaveBeenCalledWith('Siap', null, []));
  });

  it('lets the author edit and delete only their own message (AUTH-008)', () => {
    const comments = [
      {
        id: 'c1',
        authorId: 'me',
        authorName: 'Saya',
        body: 'Pesan saya',
        createdAt: '2026-10-02T00:00:00.000Z',
      },
      {
        id: 'c2',
        authorId: 'u9',
        authorName: 'Sari',
        body: 'Pesan Sari',
        createdAt: '2026-10-02T01:00:00.000Z',
      },
    ] as unknown as TaskComment[];
    setup({
      comments,
      currentUserId: 'me',
      onUpdateComment: vi.fn(),
      onDeleteComment: vi.fn(),
    });
    expect(screen.getAllByRole('button', { name: 'Edit pesan' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Hapus pesan' })).toHaveLength(1);
  });

  it('renders replies under their root message', () => {
    const comments = [
      {
        id: 'c1',
        authorId: 'u9',
        authorName: 'Dewi',
        body: 'Tolong cek alur simpan',
        createdAt: '2026-10-02T00:00:00.000Z',
        replies: [
          {
            id: 'c2',
            authorId: 'u8',
            authorName: 'Rani',
            body: 'Sudah dicek, lanjut uji',
            createdAt: '2026-10-02T01:00:00.000Z',
          },
        ],
      },
    ] as unknown as TaskComment[];
    setup({ comments });
    expect(screen.getByText('Tolong cek alur simpan')).toBeInTheDocument();
    expect(screen.getByText('Sudah dicek, lanjut uji')).toBeInTheDocument();
    expect(screen.getByText('Rani')).toBeInTheDocument();
  });

  it('supports ClickUp properties collapse toggle, expandable long spec, and Komentar/Aktivitas tab switching (AC-1..AC-3)', () => {
    const longDesc = Array.from(
      { length: 12 },
      (_, i) => `Baris spesifikasi detail ${i + 1}: validasi lengkap endpoint dan UI.`,
    ).join('\n');
    setup({
      subtask: { ...subtask, description: longDesc } as Task,
      assigneeName: undefined,
      activities: [
        {
          id: 'a1',
          workspaceId: 'w1',
          taskId: 's1',
          actorId: 'u1',
          actorName: 'Rani Dev',
          action: 'updated_status',
          metadataJson: { changes: { status: { from: 'todo', to: 'in_progress' } } },
          createdAt: '2026-10-02T03:00:00.000Z',
        },
      ],
      activityTotal: 1,
    });

    // AC-1: Subtask badge, parent link & copy ID
    expect(screen.getByText('Subtask dari')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salin ID subtask/ })).toBeInTheDocument();

    // AC-2: Empty properties collapse/expand & long description expand/collapse
    expect(screen.getByText('Belum ditugaskan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Lipat properti kosong/i }));
    expect(screen.queryByText('Belum ditugaskan')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tampilkan properti kosong/i }));
    expect(screen.getByText('Belum ditugaskan')).toBeInTheDocument();

    const expandSpec = screen.getByRole('button', { name: 'Perluas deskripsi' });
    expect(expandSpec).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(expandSpec);
    expect(screen.getByRole('button', { name: 'Lipat deskripsi' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    // AC-3: Tab switch Komentar -> Aktivitas
    fireEvent.click(screen.getByRole('tab', { name: /Aktivitas/i }));
    expect(screen.getByRole('tabpanel', { name: /Aktivitas/i })).toHaveTextContent('Rani Dev');
  });
});
