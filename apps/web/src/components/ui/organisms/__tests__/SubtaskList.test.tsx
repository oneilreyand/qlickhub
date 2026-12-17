import React from 'react';
import { fireEvent, render, screen, act, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import {
  SubtaskList,
  EMPTY_SUBTASKS_ILLUSTRATION_URL,
  LOCAL_EMPTY_SUBTASKS_ILLUSTRATION_URL,
} from '../SubtaskList';
import { taskService } from '../../../../lib/api/taskService';
import taskReducer from '../../../../store/taskSlice';
import workspaceReducer from '../../../../store/workspaceSlice';
import uiReducer from '../../../../store/uiSlice';
import type { Task } from '@qlick/contracts';

import { realtimeManager } from '../../../../hooks/useRealtimeEvents';

// Mock EventSource for realtime tests
class MockEventSource {
  static instances: MockEventSource[] = [];
  listeners: Record<string, ((event: any) => void)[]> = {};
  url: string;
  options: any;

  constructor(url: string, options: any) {
    this.url = url;
    this.options = options;
    MockEventSource.instances.push(this);
  }

  addEventListener(event: string, callback: (event: any) => void) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  emit(event: string, data: any) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((cb) => cb({ data: JSON.stringify({ data }) }));
    }
  }

  close() {
    this.listeners = {};
  }
}

vi.mock('../../../../lib/api/taskService', () => ({
  taskService: {
    listTaskComments: vi.fn().mockResolvedValue({ comments: [], total: 0, page: 1, limit: 50 }),
    createTaskComment: vi.fn(),
    deleteTaskComment: vi.fn(),
    updateTask: vi.fn(),
    completeTask: vi.fn(),
    deleteTask: vi.fn(),
  },
}));

const mockSubtasks: Task[] = [
  {
    id: 'sub-fe-1',
    workspaceId: 'ws-1',
    parentTaskId: 'parent-1',
    deliveryArea: 'frontend',
    title: 'Build Subtask Accordion UI',
    description: 'Implement Accordion molecule with smooth slide down.',
    status: 'in_progress',
    priority: 'high',
    assigneeId: 'user-fe',
    reporterId: 'user-po',
    startDate: null,
    dueDate: '2026-08-25',
    completedAt: null,
    createdAt: '2026-08-19T00:00:00.000Z',
    updatedAt: '2026-08-19T00:00:00.000Z',
  },
  {
    id: 'sub-be-1',
    workspaceId: 'ws-1',
    parentTaskId: 'parent-1',
    deliveryArea: 'backend',
    title: 'Verify Subtask Attachment APIs',
    description: 'Ensure workspace permissions and attachments work.',
    status: 'done',
    priority: 'medium',
    assigneeId: 'user-be',
    reporterId: 'user-po',
    startDate: null,
    dueDate: '2026-08-22',
    completedAt: '2026-08-19T10:00:00.000Z',
    createdAt: '2026-08-19T00:00:00.000Z',
    updatedAt: '2026-08-19T10:00:00.000Z',
  },
  {
    id: 'sub-qa-1',
    workspaceId: 'ws-1',
    parentTaskId: 'parent-1',
    deliveryArea: 'qa',
    title: 'QA Test Subtask Accordion',
    description: null,
    status: 'todo',
    priority: 'medium',
    assigneeId: 'user-qa',
    reporterId: 'user-po',
    startDate: null,
    dueDate: null,
    completedAt: null,
    createdAt: '2026-08-19T00:00:00.000Z',
    updatedAt: '2026-08-19T00:00:00.000Z',
  },
];

const mockMembers = [
  { userId: 'user-fe', role: 'dev', user: { name: 'Frontend Dev', email: 'fe@qa.com' } },
  { userId: 'user-be', role: 'dev', user: { name: 'Backend Dev', email: 'be@qa.com' } },
  { userId: 'user-qa', role: 'qa', user: { name: 'QA Engineer', email: 'qa@qa.com' } },
];

function renderWithStore(ui: React.ReactElement) {
  const store = configureStore({
    reducer: {
      task: taskReducer,
      workspace: workspaceReducer,
      ui: uiReducer,
    },
  });
  return render(<Provider store={store}>{ui}</Provider>);
}

describe('SubtaskList Organism Component', () => {
  let originalEventSource: any;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(taskService.deleteTask).mockResolvedValue({ success: true });
    realtimeManager.disconnect();
    MockEventSource.instances = [];
    originalEventSource = (global as any).EventSource;
    (global as any).EventSource = MockEventSource;
  });

  afterEach(() => {
    realtimeManager.disconnect();
    (global as any).EventSource = originalEventSource;
  });

  it('renders subtask metrics header and summary counts', () => {
    renderWithStore(
      <SubtaskList
        subtasks={mockSubtasks}
        workspaceId="ws-1"
        members={mockMembers}
        canPlan={true}
      />,
    );

    expect(screen.getByText(/Subtask Langsung \(3\)/i)).toBeInTheDocument();
    expect(screen.getByText(/1\/3 Selesai/i)).toBeInTheDocument();
    expect(screen.getByText('Frontend')).toBeInTheDocument();
    expect(screen.getByText('Backend')).toBeInTheDocument();
    expect(screen.getAllByText('QA').length).toBeGreaterThan(0);
  });

  it('filters subtasks by delivery area when clicking area filter chips', () => {
    renderWithStore(
      <SubtaskList subtasks={mockSubtasks} workspaceId="ws-1" members={mockMembers} />,
    );

    expect(screen.getByText('Build Subtask Accordion UI')).toBeInTheDocument();
    expect(screen.getByText('Verify Subtask Attachment APIs')).toBeInTheDocument();
    expect(screen.getByText('QA Test Subtask Accordion')).toBeInTheDocument();

    // Click FE filter button
    const feFilterBtn = screen.getByRole('button', { name: /^FE \(1\)$/ });
    expect(feFilterBtn).toBeInTheDocument();
    fireEvent.click(feFilterBtn);

    expect(screen.getByText('Build Subtask Accordion UI')).toBeInTheDocument();
    expect(screen.queryByText('Verify Subtask Attachment APIs')).not.toBeInTheDocument();
    expect(screen.queryByText('QA Test Subtask Accordion')).not.toBeInTheDocument();
  });

  it('renders empty state illustration and CTA when subtasks array is empty', () => {
    const onOpenCreateModal = vi.fn();
    renderWithStore(
      <SubtaskList
        subtasks={[]}
        workspaceId="ws-1"
        canPlan={true}
        onOpenCreateModal={onOpenCreateModal}
      />,
    );

    expect(
      screen.getByText(/Belum ada Subtask yang dibuat di bawah Task ini/i),
    ).toBeInTheDocument();
    const img = screen.getByAltText('Belum ada Subtask');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', EMPTY_SUBTASKS_ILLUSTRATION_URL);

    const planBtn = screen.getByRole('button', { name: /Rencanakan Subtask Pertama/i });
    expect(planBtn).toBeInTheDocument();

    fireEvent.click(planBtn);
    expect(onOpenCreateModal).toHaveBeenCalledTimes(1);
  });

  it('falls back to local illustration and then fallback icon when image loading fails', () => {
    renderWithStore(<SubtaskList subtasks={[]} workspaceId="ws-1" />);

    const img = screen.getByAltText('Belum ada Subtask');
    expect(img).toHaveAttribute('src', EMPTY_SUBTASKS_ILLUSTRATION_URL);

    // Trigger first error -> should fall back to local illustration (Option A)
    fireEvent.error(img);
    expect(img).toHaveAttribute('src', LOCAL_EMPTY_SUBTASKS_ILLUSTRATION_URL);

    // Trigger second error -> should fall back to icon (Option C)
    fireEvent.error(img);
    expect(screen.queryByAltText('Belum ada Subtask')).not.toBeInTheDocument();
  });

  it('expands accordion item when clicking subtask row and reveals inner workspace', async () => {
    renderWithStore(
      <SubtaskList subtasks={mockSubtasks} workspaceId="ws-1" members={mockMembers} />,
    );

    const subtaskTitle = screen.getByText('Build Subtask Accordion UI');
    const trigger = subtaskTitle.closest('button');
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    // Click to expand
    if (trigger) {
      fireEvent.click(trigger);
    }
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Inner tabs should now be rendered (Description, Discussion, Details)
    expect(await screen.findByRole('tab', { name: /^Deskripsi$/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Diskusi/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Detail$/i })).toBeInTheDocument();
  });

  it('displays real-time unread discussion badge on subtask row when message arrives from another member', async () => {
    renderWithStore(
      <SubtaskList
        subtasks={mockSubtasks}
        workspaceId="ws-1"
        currentUserId="user-fe"
        members={mockMembers}
      />,
    );

    // Initial state: no unread badge
    expect(screen.queryByText(/Baru/i)).not.toBeInTheDocument();

    // Verify SSE was established
    expect(MockEventSource.instances.length).toBe(1);

    // Another user ('user-qa') posts a comment on 'sub-fe-1'
    const newCommentPayload = {
      taskId: 'sub-fe-1',
      comment: {
        id: 'comm-live-1',
        taskId: 'sub-fe-1',
        authorId: 'user-qa',
        body: 'Halo Mas Budi, mohon cek API endpoint response nya ya.',
        createdAt: new Date().toISOString(),
      },
      authorId: 'user-qa',
      mentionedUserIds: [],
    };

    // Simulate incoming SSE event
    act(() => {
      MockEventSource.instances[0].emit('discussion:comment_created', newCommentPayload);
    });

    // The subtask row should now display the animated unread badge: "+1 Baru"
    expect(await screen.findByText(/\+1 Baru/i)).toBeInTheDocument();
  });

  it('lets a planner confirm deletion of one Subtask and refreshes the parent list', async () => {
    const onSubtaskDeleted = vi.fn();
    const plannerMembers = [
      ...mockMembers,
      { userId: 'user-po', role: 'po', user: { name: 'Product Owner', email: 'po@qa.com' } },
    ];
    renderWithStore(
      <SubtaskList
        subtasks={mockSubtasks}
        workspaceId="ws-1"
        currentUserId="user-po"
        members={plannerMembers}
        canPlan={true}
        onSubtaskDeleted={onSubtaskDeleted}
      />,
    );

    fireEvent.click(screen.getByText('Build Subtask Accordion UI').closest('button')!);
    fireEvent.click(await screen.findByRole('tab', { name: /^Detail$/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus Subtask' }));

    const confirmation = await screen.findByRole('dialog', { name: 'Hapus Subtask?' });
    expect(confirmation).toHaveTextContent(
      /Tautan Requirement\/dokumen dan lampiran yang dapat dihapus harus dibersihkan terlebih dahulu/i,
    );
    expect(confirmation).toHaveTextContent(
      /evidence QA, Bug, QA Sign-off, dan Keputusan Rilis yang tidak dapat diubah akan memblokir penghapusan/i,
    );
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Hapus Subtask' }));

    await waitFor(() => {
      expect(taskService.deleteTask).toHaveBeenCalledWith('ws-1', 'sub-fe-1');
      expect(onSubtaskDeleted).toHaveBeenCalledWith('sub-fe-1');
    });
    expect(screen.queryByRole('dialog', { name: 'Hapus Subtask?' })).not.toBeInTheDocument();
  });

  it('hides Subtask deletion from non-planners and keeps confirmation open on API failure', async () => {
    const onSubtaskDeleted = vi.fn();
    const plannerMembers = [
      ...mockMembers,
      { userId: 'user-po', role: 'po', user: { name: 'Product Owner', email: 'po@qa.com' } },
    ];

    const firstRender = renderWithStore(
      <SubtaskList
        subtasks={mockSubtasks}
        workspaceId="ws-1"
        currentUserId="user-fe"
        members={mockMembers}
        canPlan={false}
      />,
    );
    fireEvent.click(screen.getByText('Build Subtask Accordion UI').closest('button')!);
    fireEvent.click(await screen.findByRole('tab', { name: /^detail$/i }));
    expect(screen.queryByRole('button', { name: 'Hapus Subtask' })).not.toBeInTheDocument();
    firstRender.unmount();

    vi.mocked(taskService.deleteTask).mockRejectedValueOnce(
      new Error('Delete subtask request failed'),
    );
    renderWithStore(
      <SubtaskList
        subtasks={mockSubtasks}
        workspaceId="ws-1"
        currentUserId="user-po"
        members={plannerMembers}
        canPlan={true}
        onSubtaskDeleted={onSubtaskDeleted}
      />,
    );
    fireEvent.click(screen.getByText('Build Subtask Accordion UI').closest('button')!);
    fireEvent.click(await screen.findByRole('tab', { name: /^detail$/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Hapus Subtask' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Hapus Subtask?' });
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Hapus Subtask' }));

    await waitFor(() => expect(taskService.deleteTask).toHaveBeenCalledWith('ws-1', 'sub-fe-1'));
    expect(onSubtaskDeleted).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Hapus Subtask?' })).toBeInTheDocument();
  });

  it('switches cleanly between Tabel, Timeline (Hero Gantt), and Handoff modes', () => {
    const onOpenSubtaskPage = vi.fn();
    renderWithStore(
      <SubtaskList
        subtasks={mockSubtasks}
        workspaceId="ws-1"
        members={mockMembers}
        canPlan={true}
        onOpenCreateModal={vi.fn()}
        onOpenSubtaskPage={onOpenSubtaskPage}
      />,
    );

    // Clicking assignee text on the right side of a row must still expand the accordion
    fireEvent.click(screen.getByText('Frontend Dev'));
    expect(screen.getByText('Build Subtask Accordion UI').closest('button')).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    // Quick-open page button triggers onOpenSubtaskPage
    fireEvent.click(screen.getAllByRole('button', { name: 'Buka halaman penuh' })[0]);
    expect(onOpenSubtaskPage).toHaveBeenCalledWith('sub-fe-1');

    // Switch to Timeline: Hero Gantt grid visible, full 4-card handoff hidden
    fireEvent.click(screen.getByRole('tab', { name: /Timeline/i }));
    expect(screen.getByRole('grid', { name: 'Kalender jadwal peran' })).toBeInTheDocument();
    expect(screen.queryByText('Alur Handoff Antarperan')).not.toBeInTheDocument();

    // Switch to Handoff: 4-card handoff pipeline visible, Gantt grid hidden
    fireEvent.click(screen.getByRole('tab', { name: /Handoff/i }));
    expect(screen.getByText('Alur Handoff Antarperan')).toBeInTheDocument();
    expect(screen.queryByRole('grid', { name: 'Kalender jadwal peran' })).not.toBeInTheDocument();
  });
});
