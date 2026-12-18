import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  parseTaskHubQueryState,
  patchTaskHubQueryState,
} from '../../../../../lib/utils/taskHubQueryState';
import { TaskHubControlsBar } from '../TaskHubControlsBar';

describe('TaskHubControlsBar', () => {
  const defaultProps = {
    selectedFolderName: 'Payment Integration',
    visibleTasksCount: 4,
    searchQuery: '',
    onSearchChange: vi.fn(),
    onSearchClear: vi.fn(),
    viewMode: 'table' as const,
    onViewModeChange: vi.fn(),
    dateRange: undefined,
    onDateRangeChange: vi.fn(),
    statusFilter: 'ALL',
    onStatusFilterChange: vi.fn(),
    statusFilters: [
      { label: 'SEMUA', value: 'ALL' },
      { label: 'Selesai', value: 'done' },
    ],
  };

  it('renders Feature counter suffix and folder scope correctly', async () => {
    render(<TaskHubControlsBar {...defaultProps} />);

    expect(screen.getByText('Cakupan Folder')).toBeInTheDocument();
    expect(screen.getByText('Payment Integration')).toBeInTheDocument();
    expect(await screen.findByText('4 Feature')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Cari feature berdasarkan ID atau judul...'),
    ).toBeInTheDocument();
  });

  it('renders involvement scope toggle and triggers onInvolvementFilterChange', () => {
    const onInvolvementFilterChange = vi.fn();

    render(
      <TaskHubControlsBar
        {...defaultProps}
        involvementFilter="all"
        onInvolvementFilterChange={onInvolvementFilterChange}
      />,
    );

    const allBtn = screen.getByRole('button', { name: 'Semua Feature' });
    const mineBtn = screen.getByRole('button', { name: 'Filter Feature yang melibatkan saya' });

    expect(allBtn).toBeInTheDocument();
    expect(mineBtn).toBeInTheDocument();

    fireEvent.click(mineBtn);
    expect(onInvolvementFilterChange).toHaveBeenCalledWith('mine');
  });

  it('switches between daftar, Kanban, and jadwal view modes', () => {
    const onViewModeChange = vi.fn();

    render(<TaskHubControlsBar {...defaultProps} onViewModeChange={onViewModeChange} />);

    const timelineBtn = screen.getByRole('tab', { name: 'Jadwal Feature' });
    expect(screen.getByRole('tab', { name: 'Daftar' })).toHaveAttribute('aria-pressed', 'true');
    const kanbanBtn = screen.getByRole('tab', { name: 'Kanban' });
    expect(kanbanBtn).toHaveAttribute('aria-pressed', 'false');
    expect(timelineBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(kanbanBtn);
    expect(onViewModeChange).toHaveBeenCalledWith('kanban');
    fireEvent.click(timelineBtn);
    expect(onViewModeChange).toHaveBeenCalledWith('timeline');
  });

  it('renders priority filter dropdown and triggers onPriorityFilterChange', () => {
    const onPriorityFilterChange = vi.fn();

    render(
      <TaskHubControlsBar
        {...defaultProps}
        priorityFilter="ALL"
        onPriorityFilterChange={onPriorityFilterChange}
      />,
    );

    const prioritySelect = screen.getByRole('combobox', {
      name: 'Filter task berdasarkan prioritas',
    });
    expect(prioritySelect).toHaveValue('ALL');

    fireEvent.change(prioritySelect, { target: { value: 'urgent' } });
    expect(onPriorityFilterChange).toHaveBeenCalledWith('urgent');
  });

  it('syncs priorityFilter safely through taskHubQueryState', () => {
    const initial = new URLSearchParams('priority=high');
    expect(parseTaskHubQueryState(initial).priorityFilter).toBe('high');
    expect(parseTaskHubQueryState(new URLSearchParams('priority=invalid')).priorityFilter).toBe(
      'ALL',
    );
    expect(patchTaskHubQueryState(initial, { priorityFilter: 'urgent' }).get('priority')).toBe(
      'urgent',
    );
    expect(patchTaskHubQueryState(initial, { priorityFilter: 'ALL' }).has('priority')).toBe(false);
  });

  it('renders group by selector and collapse-all button in table mode', () => {
    const onGroupByChange = vi.fn();
    const onToggleCollapseAll = vi.fn();

    render(
      <TaskHubControlsBar
        {...defaultProps}
        groupBy="status"
        onGroupByChange={onGroupByChange}
        isAllCollapsed={false}
        onToggleCollapseAll={onToggleCollapseAll}
      />,
    );

    const groupSelect = screen.getByRole('combobox', {
      name: 'Kelompokkan Feature berdasarkan',
    });
    expect(groupSelect).toHaveValue('status');
    fireEvent.change(groupSelect, { target: { value: 'folder' } });
    expect(onGroupByChange).toHaveBeenCalledWith('folder');

    fireEvent.click(screen.getByRole('button', { name: /tutup semua/i }));
    expect(onToggleCollapseAll).toHaveBeenCalledTimes(1);
  });
});
