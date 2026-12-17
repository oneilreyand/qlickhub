import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import type { Task } from '@qlick/contracts';
import { SubtaskProgressCharts } from '../SubtaskProgressCharts';

const sampleSubtasks: Task[] = [
  {
    id: 'sub-1',
    workspaceId: 'ws-1',
    parentTaskId: 'feat-1',
    deliveryArea: 'backend',
    title: 'API Gate',
    status: 'done',
    priority: 'high',
    reporterId: 'user-po',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
  {
    id: 'sub-2',
    workspaceId: 'ws-1',
    parentTaskId: 'feat-1',
    deliveryArea: 'frontend',
    title: 'UI Panel',
    status: 'in_progress',
    priority: 'medium',
    reporterId: 'user-po',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
  {
    id: 'sub-3',
    workspaceId: 'ws-1',
    parentTaskId: 'feat-1',
    deliveryArea: 'qa',
    title: 'QA Sign-off Spec',
    status: 'in_review',
    priority: 'medium',
    reporterId: 'user-po',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
];

describe('SubtaskProgressCharts', () => {
  it('renders donut breakdown and active area bars only (omitting 0-count areas)', () => {
    render(<SubtaskProgressCharts subtasks={sampleSubtasks} />);

    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
    expect(screen.getByText('Backend')).toBeInTheDocument();
    expect(screen.getByText('Frontend')).toBeInTheDocument();
    expect(screen.getByText('QA')).toBeInTheDocument();
    expect(screen.queryByText('Mobile')).not.toBeInTheDocument();
    expect(screen.queryByText('Fullstack')).not.toBeInTheDocument();
  });

  it('toggles area filter callback when clicking an area bar', () => {
    const onSelectArea = vi.fn();
    const { rerender } = render(
      <SubtaskProgressCharts
        subtasks={sampleSubtasks}
        selectedArea="all"
        onSelectArea={onSelectArea}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Backend/i }));
    expect(onSelectArea).toHaveBeenCalledWith('backend');

    rerender(
      <SubtaskProgressCharts
        subtasks={sampleSubtasks}
        selectedArea="backend"
        onSelectArea={onSelectArea}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset filter' }));
    expect(onSelectArea).toHaveBeenCalledWith('all');
  });

  it('returns null when there are no subtasks', () => {
    const { container } = render(<SubtaskProgressCharts subtasks={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
