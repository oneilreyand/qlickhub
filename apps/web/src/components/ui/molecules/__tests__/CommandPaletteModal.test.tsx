import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Task } from '@qlick/contracts';
import { CommandPaletteModal } from '../CommandPaletteModal';

const sampleTasks: Task[] = [
  {
    id: 'feat-1',
    workspaceId: 'ws-1',
    parentTaskId: null,
    title: 'Checkout QRIS Flow',
    status: 'in_progress',
    priority: 'urgent',
    dueDate: '2026-12-20',
    reporterId: 'user-1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'sub-1',
    workspaceId: 'ws-1',
    parentTaskId: 'feat-1',
    title: 'Child Subtask Excluded',
    status: 'todo',
    priority: 'medium',
    reporterId: 'user-1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'feat-other-ws',
    workspaceId: 'ws-2',
    parentTaskId: null,
    title: 'Other Workspace Feature',
    status: 'todo',
    priority: 'low',
    reporterId: 'user-1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

describe('CommandPaletteModal', () => {
  it('filters workspace Features and navigation shortcuts and supports keyboard Enter selection', () => {
    const onClose = vi.fn();
    const onNavigate = vi.fn();

    render(
      <CommandPaletteModal
        isOpen
        onClose={onClose}
        activeRole="po"
        tasks={sampleTasks}
        activeWorkspaceId="ws-1"
        onNavigate={onNavigate}
      />,
    );

    expect(screen.getByText('Checkout QRIS Flow')).toBeInTheDocument();
    expect(screen.queryByText('Child Subtask Excluded')).not.toBeInTheDocument();
    expect(screen.queryByText('Other Workspace Feature')).not.toBeInTheDocument();

    const searchInput = screen.getByLabelText('Cari Feature atau menu cepat');
    fireEvent.change(searchInput, { target: { value: 'QRIS' } });

    expect(screen.getByText('Checkout QRIS Flow')).toBeInTheDocument();
    expect(screen.queryByText('Beranda Workspace')).not.toBeInTheDocument();

    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith('/work/features/feat-1');
  });

  it('restricts navigation shortcuts to /tickets for the support role', () => {
    render(
      <CommandPaletteModal
        isOpen
        onClose={vi.fn()}
        activeRole="support"
        tasks={sampleTasks}
        activeWorkspaceId="ws-1"
        onNavigate={vi.fn()}
      />,
    );

    expect(screen.getByText('Tiket User')).toBeInTheDocument();
    expect(screen.queryByText('Beranda Workspace')).not.toBeInTheDocument();
    expect(screen.queryByText('Checkout QRIS Flow')).not.toBeInTheDocument();
  });
});
