import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ParentTaskDeliveryTrace, Task } from '@qlick/contracts';
import {
  FeaturePrdRail,
  FeaturePrdSummary,
  FeatureTaskRail,
  FeatureTaskSummary,
  FeatureBugRail,
} from '../FeatureStagePanels';

const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const subtaskBe = {
  id: id(10),
  title: 'Endpoint subtask',
  status: 'todo',
  priority: 'high',
  deliveryArea: 'backend',
  assigneeId: id(50),
  startDate: '2026-09-30',
  dueDate: '2026-10-02',
} as unknown as Task;
const subtaskFe = {
  id: id(11),
  title: 'Kanban baca-saja',
  status: 'todo',
  priority: 'medium',
  deliveryArea: 'frontend',
  assigneeId: null,
} as unknown as Task;

const feature = {
  id: id(1),
  title: 'Sistem Manajemen Tugas',
  status: 'todo',
  priority: 'high',
  startDate: '2026-09-30',
  dueDate: '2026-10-05',
} as unknown as Task;

function node(n: number, code: string, acs: number, subtasks: Task[]) {
  return {
    requirement: { id: id(100 + n), code, title: `Judul ${code}` },
    acceptanceCriteria: Array.from({ length: acs }, (_, i) => ({
      id: id(200 + n * 10 + i),
      code: `AC-${i + 1}`,
      text: `Kriteria ${code} ${i + 1}`,
      status: 'active',
    })),
    implementingSubtasks: subtasks,
    totalAcceptanceCriteria: acs,
    totalImplementingSubtasks: subtasks.length,
  };
}

const trace = {
  requirements: [node(1, 'REQ-1', 2, [subtaskBe]), node(2, 'REQ-2', 1, [subtaskBe, subtaskFe])],
} as unknown as ParentTaskDeliveryTrace;

const brief = {
  currentVersion: {
    contentMarkdown: 'Tim perlu melihat semua pekerjaan.',
    inScope: [{ id: 'a', text: 'Kanban baca-saja' }],
    outScope: [{ id: 'b', text: 'Drag & drop kartu' }],
  },
} as never;
/** Brief with a document status, for the P7 approve action. */
const briefWithStatus = (status: string) =>
  ({
    ...(brief as object),
    document: { title: 'Brief', status },
  }) as never;

describe('FeaturePrdSummary', () => {
  it('shows the Brief status and lets a planner approve a draft Brief (E2E-SDLC-FLOW P7, AC-11)', async () => {
    const onApproveBrief = vi.fn().mockResolvedValue(undefined);
    const draft = briefWithStatus('draft');
    const { rerender } = render(
      <FeaturePrdSummary
        productBrief={draft}
        trace={trace}
        showBrief
        onEditBrief={vi.fn()}
        onManageRequirements={vi.fn()}
        canApproveBrief
        onApproveBrief={onApproveBrief}
      />,
    );
    expect(screen.getByTestId('product-brief-status')).toHaveTextContent('Draft');
    expect(screen.getByText(/QA belum bisa memulai siklus uji/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Setujui Brief' }));
    expect(onApproveBrief).toHaveBeenCalledTimes(1);

    const approved = briefWithStatus('approved');
    rerender(
      <FeaturePrdSummary
        productBrief={approved}
        trace={trace}
        showBrief
        onEditBrief={vi.fn()}
        onManageRequirements={vi.fn()}
        canApproveBrief
        onApproveBrief={onApproveBrief}
      />,
    );
    expect(screen.getByTestId('product-brief-status')).toHaveTextContent('Disetujui');
    expect(screen.queryByRole('button', { name: 'Setujui Brief' })).not.toBeInTheDocument();
  });

  it('offers Lihat instead of Edit/Kelola to read-only roles (UXP-5, F14)', () => {
    render(
      <FeaturePrdSummary
        productBrief={briefWithStatus('draft')}
        trace={trace}
        showBrief
        onEditBrief={vi.fn()}
        onManageRequirements={vi.fn()}
        canEdit={false}
      />,
    );
    expect(screen.getAllByRole('button', { name: 'Lihat' })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kelola' })).not.toBeInTheDocument();
  });

  it('hides the approve action from non-planners', () => {
    render(
      <FeaturePrdSummary
        productBrief={briefWithStatus('draft')}
        trace={trace}
        showBrief
        onEditBrief={vi.fn()}
        onManageRequirements={vi.fn()}
        canApproveBrief={false}
        onApproveBrief={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Setujui Brief' })).not.toBeInTheDocument();
  });

  it('menampilkan brief, scope, dan REQ → AC dari jejak delivery', () => {
    const onEditBrief = vi.fn();
    const onManage = vi.fn();
    render(
      <FeaturePrdSummary
        productBrief={brief}
        trace={trace}
        showBrief
        onEditBrief={onEditBrief}
        onManageRequirements={onManage}
      />,
    );

    expect(screen.getByText('Tim perlu melihat semua pekerjaan.')).toBeInTheDocument();
    expect(screen.getByText('Kanban baca-saja')).toBeInTheDocument();
    expect(screen.getByText('Drag & drop kartu')).toBeInTheDocument();
    expect(screen.getByText('Kriteria REQ-1 2')).toBeInTheDocument();
    expect(screen.getByText('Judul REQ-2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kelola' }));
    expect(onEditBrief).toHaveBeenCalled();
    expect(onManage).toHaveBeenCalled();
  });

  it('menampilkan ringkasan cakupan PRD, toggle Tabel Matriks, dan slot editor inline', () => {
    render(
      <FeaturePrdSummary
        productBrief={brief}
        trace={trace}
        showBrief
        onEditBrief={vi.fn()}
        onManageRequirements={vi.fn()}
        isEditingBrief
        briefInlineEditor={<div data-testid="inline-brief-editor">Editor Brief Inline</div>}
      />,
    );

    expect(screen.getByRole('region', { name: 'Ringkasan cakupan PRD' })).toHaveTextContent(
      /2 Requirement.*100%/i,
    );
    expect(screen.getByTestId('inline-brief-editor')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Tabel Matriks' }));
    expect(screen.getByRole('columnheader', { name: 'Kode' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Acceptance Criteria' })).toBeInTheDocument();
    expect(screen.getByText('1 subtask')).toBeInTheDocument();
  });

  it('menyembunyikan brief untuk subtask dan menampilkan keadaan kosong', () => {
    render(
      <FeaturePrdSummary
        productBrief={null}
        trace={null}
        showBrief={false}
        onEditBrief={vi.fn()}
        onManageRequirements={vi.fn()}
      />,
    );
    expect(screen.queryByRole('region', { name: 'Product Brief' })).not.toBeInTheDocument();
    expect(screen.getByText(/Belum ada Requirement tertaut/)).toBeInTheDocument();
  });
});

describe('FeaturePrdRail', () => {
  it('menghitung kelengkapan dan melanjutkan ke Task', () => {
    const onContinue = vi.fn();
    render(<FeaturePrdRail productBrief={brief} trace={trace} showBrief onContinue={onContinue} />);

    const rail = within(screen.getByRole('complementary', { name: 'Kelengkapan PRD' }));
    expect(rail.getByText(/2 requirement/)).toBeInTheDocument();
    expect(rail.getByText(/Setiap requirement punya AC \(3\)/)).toBeInTheDocument();
    expect(rail.getAllByText(/terpenuhi/)).toHaveLength(3);
    fireEvent.click(rail.getByRole('button', { name: 'Lanjut ke Task' }));
    expect(onContinue).toHaveBeenCalled();
  });

  it('menandai belum terpenuhi bila requirement tanpa AC', () => {
    const incomplete = {
      requirements: [node(1, 'REQ-1', 0, [])],
    } as unknown as ParentTaskDeliveryTrace;
    render(
      <FeaturePrdRail productBrief={null} trace={incomplete} showBrief onContinue={vi.fn()} />,
    );
    expect(screen.getAllByText(/belum terpenuhi/).length).toBeGreaterThanOrEqual(2);
  });
});

describe('FeatureTaskSummary', () => {
  const assigneeNameOf = (userId?: string | null) => (userId === id(50) ? 'Dina Nur' : undefined);

  it('menampilkan root task, subtask dengan label REQ, area, jadwal, dan inisial', () => {
    const onOpenSubtask = vi.fn();
    render(
      <FeatureTaskSummary
        task={feature}
        subtasks={[subtaskBe, subtaskFe]}
        trace={trace}
        assigneeNameOf={assigneeNameOf}
        isSubtask={false}
        canPlan
        onEditTask={vi.fn()}
        onOpenSubtask={onOpenSubtask}
        onManageSubtasks={vi.fn()}
        onAddSubtask={vi.fn()}
      />,
    );

    expect(screen.getByText('Mencakup REQ-1, REQ-2')).toBeInTheDocument();
    expect(screen.getByText('Subtask (2)')).toBeInTheDocument();
    const row = screen.getByRole('button', { name: /Endpoint subtask/ });
    expect(within(row).getByText('BE')).toBeInTheDocument();
    expect(within(row).getByText('REQ-1')).toBeInTheDocument();
    expect(within(row).getByText('REQ-2')).toBeInTheDocument();
    expect(within(row).getByText('30 Sep – 2 Okt')).toBeInTheDocument();
    expect(within(row).getByText('DN')).toBeInTheDocument();
    // UXP-6 (F7): status subtask terlihat di ringkasan.
    expect(within(row).getByText('Belum Dikerjakan')).toBeInTheDocument();

    fireEvent.click(row);
    expect(onOpenSubtask).toHaveBeenCalledWith(subtaskBe.id);
    expect(screen.getByRole('button', { name: '+ Subtask' })).toBeInTheDocument();
  });

  it('menyembunyikan + Subtask tanpa izin merencanakan', () => {
    render(
      <FeatureTaskSummary
        task={feature}
        subtasks={[]}
        trace={null}
        assigneeNameOf={() => undefined}
        isSubtask={false}
        canPlan={false}
        onEditTask={vi.fn()}
        onOpenSubtask={vi.fn()}
        onManageSubtasks={vi.fn()}
        onAddSubtask={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: '+ Subtask' })).not.toBeInTheDocument();
    expect(screen.getByText(/Belum ada subtask/)).toBeInTheDocument();
  });

  it('labels detail and subtask actions as viewing for read-only roles (UXP-5, F14)', () => {
    const onEditTask = vi.fn();
    render(
      <FeatureTaskSummary
        task={feature}
        subtasks={[]}
        trace={null}
        assigneeNameOf={() => undefined}
        isSubtask={false}
        canPlan={false}
        canEditDetails={false}
        onEditTask={onEditTask}
        onOpenSubtask={vi.fn()}
        onManageSubtasks={vi.fn()}
        onAddSubtask={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Edit detail' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kelola' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lihat semua' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lihat detail' }));
    expect(onEditTask).toHaveBeenCalledTimes(1);
  });
});

describe('FeatureBugRail (FEATURE-BUG-SIGNALS)', () => {
  const bug = (status: string, severity: string) => ({ status, severity }) as never;

  it('counts unfinished Bugs and flags critical/high ones', () => {
    const onOpenBugs = vi.fn();
    render(
      <FeatureBugRail
        state={{
          bugs: [
            bug('open', 'critical'),
            bug('resolved', 'high'),
            bug('in_progress', 'low'),
            bug('verified', 'critical'),
            bug('rejected', 'high'),
          ],
          error: null,
          permissionDenied: false,
        }}
        onOpenBugs={onOpenBugs}
      />,
    );
    expect(screen.getByText('3 Bug belum selesai')).toBeInTheDocument();
    expect(screen.getByText('2 kritis/tinggi — menahan rilis')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lihat Bug' }));
    expect(onOpenBugs).toHaveBeenCalledTimes(1);
  });

  it('says when every Bug is done, when there are none, and while loading', () => {
    const { rerender } = render(
      <FeatureBugRail
        state={{ bugs: [bug('verified', 'high')], error: null, permissionDenied: false }}
        onOpenBugs={vi.fn()}
      />,
    );
    expect(screen.getByText('Semua Bug sudah selesai.')).toBeInTheDocument();
    rerender(
      <FeatureBugRail
        state={{ bugs: [], error: null, permissionDenied: false }}
        onOpenBugs={vi.fn()}
      />,
    );
    expect(screen.getByText('Belum ada Bug.')).toBeInTheDocument();
    rerender(<FeatureBugRail onOpenBugs={vi.fn()} />);
    expect(screen.getByText('Memuat Bug…')).toBeInTheDocument();
  });

  it('shows nothing when Bugs are not readable', () => {
    const { container } = render(
      <FeatureBugRail
        state={{ bugs: [], error: null, permissionDenied: true }}
        onOpenBugs={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('FeatureTaskRail', () => {
  it('merangkum cakupan tanpa tombol Apply mati dan menjelaskan jalur Buat Feature', () => {
    render(<FeatureTaskRail trace={trace} />);
    const rail = within(screen.getByRole('complementary', { name: 'Cakupan requirement' }));
    expect(rail.getByText('1 subtask')).toBeInTheDocument();
    expect(rail.getByText('2 subtask')).toBeInTheDocument();
    expect(rail.getByText('Semua requirement punya subtask.')).toBeInTheDocument();
    // Expectation changed (Owner, 2026-11-03): the permanently disabled button confused users.
    expect(rail.queryByRole('button', { name: /Apply/ })).toBeNull();
    expect(
      rail.getByText(/Apply hanya tersedia untuk Feature yang dibuat lewat Buat Feature/),
    ).toBeInTheDocument();
  });

  it('tidak mengarahkan peran baca saja ke Kelola (UXP-5)', () => {
    render(<FeatureTaskRail trace={trace} specApplied canEdit={false} />);
    expect(screen.queryByText(/lewat Kelola/)).toBeNull();
    expect(screen.getByText(/diubah oleh Product Owner atau Admin/)).toBeInTheDocument();
  });

  it('menyebut Feature yang sudah diterapkan dari Feature Spec', () => {
    render(<FeatureTaskRail trace={trace} specApplied />);
    expect(screen.getByText(/sudah diterapkan dari Plan → PRD → Task/)).toBeInTheDocument();
  });

  it('memberi tahu requirement yang belum punya subtask', () => {
    const partial = {
      requirements: [node(1, 'REQ-1', 1, []), node(2, 'REQ-2', 1, [subtaskBe])],
    } as unknown as ParentTaskDeliveryTrace;
    render(<FeatureTaskRail trace={partial} />);
    expect(screen.getByText('1 requirement belum punya subtask.')).toBeInTheDocument();
  });
});
