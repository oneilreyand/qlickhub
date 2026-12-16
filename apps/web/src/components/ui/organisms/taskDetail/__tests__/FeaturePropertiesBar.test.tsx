import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FolderTreeNode, Task } from '@qlick/contracts';
import type { WorkspaceMemberItem } from '../../../../../lib/api/workspaceService';
import type { ReleaseReadinessViewState } from '../../../../../lib/hooks/useReleaseReadinessMap';
import { FeaturePropertiesBar } from '../FeaturePropertiesBar';

const workspaceId = '10000000-0000-4000-8000-000000000001';
const userId = '10000000-0000-4000-8000-000000000010';
const folderId = '10000000-0000-4000-8000-000000000020';

const baseTask: Task = {
  id: '10000000-0000-4000-8000-000000000002',
  workspaceId,
  title: 'Checkout QRIS v2',
  status: 'in_progress',
  priority: 'high',
  folderId: null,
  startDate: '2026-10-01',
  dueDate: '2026-10-14',
  reporterId: userId,
  featureStage: 'applied',
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

const folders: FolderTreeNode[] = [
  {
    id: folderId,
    workspaceId,
    name: 'Oktober',
    parentFolderId: null,
    position: 0,
    createdBy: userId,
    archivedAt: null,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    children: [],
  },
];

const members = [
  {
    userId,
    role: 'po',
    user: { id: userId, name: 'Reyand PO', email: 'reyand@example.test' },
  },
] as unknown as WorkspaceMemberItem[];

const readinessState: ReleaseReadinessViewState = {
  isLoading: false,
  error: null,
  permissionDenied: false,
  snapshot: {
    schemaVersion: 3,
    evaluation: {
      ready: true,
      gates: [],
    },
  } as unknown as ReleaseReadinessViewState['snapshot'],
};

describe('FeaturePropertiesBar', () => {
  it('allows Planner to update status, priority, folder, and valid schedule inline', async () => {
    const onUpdateProperties = vi.fn().mockResolvedValue(undefined);
    const onOpenRelease = vi.fn();

    render(
      <FeaturePropertiesBar
        task={baseTask}
        folders={folders}
        members={members}
        canPlan
        releaseReadinessState={readinessState}
        onUpdateProperties={onUpdateProperties}
        onOpenRelease={onOpenRelease}
      />,
    );

    expect(screen.getByText('PIC Reyand PO')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Ubah status Feature'), {
      target: { value: 'in_review' },
    });
    expect(onUpdateProperties).toHaveBeenCalledWith({ status: 'in_review' });

    fireEvent.change(screen.getByLabelText('Ubah prioritas Feature'), {
      target: { value: 'urgent' },
    });
    expect(onUpdateProperties).toHaveBeenCalledWith({ priority: 'urgent' });

    fireEvent.change(screen.getByLabelText('Ubah folder Feature'), {
      target: { value: folderId },
    });
    expect(onUpdateProperties).toHaveBeenCalledWith({ folderId });

    fireEvent.click(screen.getByRole('button', { name: 'Ubah jadwal Feature' }));
    fireEvent.change(screen.getByLabelText('Tanggal mulai'), { target: { value: '2026-10-02' } });
    fireEvent.change(screen.getByLabelText('Tenggat'), { target: { value: '2026-10-15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() =>
      expect(onUpdateProperties).toHaveBeenCalledWith({
        startDate: '2026-10-02',
        dueDate: '2026-10-15',
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lihat kesiapan rilis di panel kanan' }));
    expect(onOpenRelease).toHaveBeenCalledTimes(1);
  });

  it('rejects inverted schedule client-side (FLOW-004) and retains draft on 409 error (DOMAIN-005)', async () => {
    const onUpdateProperties = vi
      .fn()
      .mockRejectedValue(new Error('Subtask berada di luar rentang Feature'));

    const { rerender } = render(
      <FeaturePropertiesBar
        task={baseTask}
        folders={folders}
        members={members}
        canPlan
        onUpdateProperties={onUpdateProperties}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ubah jadwal Feature' }));
    fireEvent.change(screen.getByLabelText('Tanggal mulai'), { target: { value: '2026-10-20' } });
    fireEvent.change(screen.getByLabelText('Tenggat'), { target: { value: '2026-10-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(onUpdateProperties).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Tenggat'), { target: { value: '2026-10-22' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() =>
      expect(onUpdateProperties).toHaveBeenCalledWith({
        startDate: '2026-10-20',
        dueDate: '2026-10-22',
      }),
    );

    rerender(
      <FeaturePropertiesBar
        task={baseTask}
        folders={folders}
        members={members}
        canPlan
        error="Subtask berada di luar rentang Feature"
        onUpdateProperties={onUpdateProperties}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Atur jadwal Feature' })).toBeInTheDocument();
    expect(screen.getByLabelText('Tanggal mulai')).toHaveValue('2026-10-20');
    expect(screen.getByRole('alert')).toHaveTextContent('Subtask berada di luar rentang Feature');
  });

  it('renders read-only badges for non-Planners (FLOW-002)', () => {
    render(
      <FeaturePropertiesBar
        task={baseTask}
        folders={folders}
        members={members}
        canPlan={false}
        onUpdateProperties={vi.fn()}
      />,
    );

    expect(screen.queryByLabelText('Ubah status Feature')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Ubah prioritas Feature')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Ubah folder Feature')).not.toBeInTheDocument();
    expect(screen.getByText('Sedang Dikerjakan')).toBeInTheDocument();
    expect(screen.getByText('Tinggi')).toBeInTheDocument();
    expect(screen.getByText('Tanpa Folder')).toBeInTheDocument();
  });
});
