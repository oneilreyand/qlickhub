import type { WorkspaceItem } from '../../lib/api/workspaceService';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '@qlick/contracts';
import { SubtaskWorkPage } from '../SubtaskWorkPage';
import authReducer from '../../store/authSlice';
import workspaceReducer from '../../store/workspaceSlice';
import taskReducer from '../../store/taskSlice';
import uiReducer from '../../store/uiSlice';

const mocks = vi.hoisted(() => ({
  getTask: vi.fn(),
  updateTask: vi.fn(),
  listTaskComments: vi.fn(),
  listTaskActivity: vi.fn(),
  listAcceptanceChecks: vi.fn(),
  setAcceptanceCheck: vi.fn(),
  createTaskComment: vi.fn(),
  getTrace: vi.fn(),
  getMembers: vi.fn(),
  getTaskTestExecutions: vi.fn(),
}));

vi.mock('../../lib/api/taskService', () => ({
  taskService: {
    getTask: (...a: unknown[]) => mocks.getTask(...a),
    updateTask: (...a: unknown[]) => mocks.updateTask(...a),
    listTaskComments: (...a: unknown[]) => mocks.listTaskComments(...a),
    listTaskActivity: (...a: unknown[]) => mocks.listTaskActivity(...a),
    listAcceptanceChecks: (...a: unknown[]) => mocks.listAcceptanceChecks(...a),
    setAcceptanceCheck: (...a: unknown[]) => mocks.setAcceptanceCheck(...a),
    createTaskComment: (...a: unknown[]) => mocks.createTaskComment(...a),
  },
}));
vi.mock('../../lib/api/traceabilityService', () => ({
  traceabilityService: { getParentTaskDeliveryTrace: (...a: unknown[]) => mocks.getTrace(...a) },
}));
vi.mock('../../lib/api/testManagementService', () => ({
  testManagementService: {
    getTaskTestExecutions: (...a: unknown[]) => mocks.getTaskTestExecutions(...a),
  },
}));
vi.mock('../../lib/api/workspaceService', () => ({
  workspaceService: { getMembers: (...a: unknown[]) => mocks.getMembers(...a) },
}));

const workspaceId = '10000000-0000-4000-8000-000000000001';
const parentId = '10000000-0000-4000-8000-000000000002';
const subtaskId = '10000000-0000-4000-8000-000000000003';
const devId = '10000000-0000-4000-8000-000000000099';

const parent = {
  id: parentId,
  workspaceId,
  title: 'Checkout',
  status: 'in_progress',
  priority: 'high',
  reporterId: devId,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
} as Task;
const subtask = {
  ...parent,
  id: subtaskId,
  parentTaskId: parentId,
  title: 'Form pembayaran',
  deliveryArea: 'frontend',
  status: 'todo',
  assigneeId: devId,
} as Task;

function renderPage(role = 'dev') {
  const store = configureStore({
    reducer: { auth: authReducer, workspace: workspaceReducer, task: taskReducer, ui: uiReducer },
    preloadedState: {
      auth: {
        currentUser: {
          id: devId,
          email: 'dev@example.test',
          name: 'Dev',
          role,
          onboardingCompletedAt: '2026-08-23T00:00:00.000Z',
        },
        isAuthenticated: true,
        showOnboardingModal: false,
        status: 'succeeded' as const,
        error: null,
      },
      workspace: {
        // The page authorises by the active Workspace role (E2E-SDLC-FLOW P1).
        workspaces: [{ id: workspaceId, name: 'Workspace', role } as unknown as WorkspaceItem],
        activeWorkspaceId: workspaceId,
        members: [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized: true,
        error: null,
      },
    },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/work/subtasks/${subtaskId}`]}>
        <Routes>
          <Route path="/work/subtasks/:subtaskId" element={<SubtaskWorkPage />} />
          <Route path="/my-tasks" element={<div>Tugas Saya destination</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('SubtaskWorkPage', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((m) => m.mockReset());
    mocks.getTask.mockImplementation((_w: string, id: string) =>
      Promise.resolve(id === subtaskId ? subtask : parent),
    );
    mocks.listTaskComments.mockResolvedValue({ comments: [] });
    mocks.listTaskActivity.mockResolvedValue({ activities: [], total: 0, page: 1, limit: 50 });
    mocks.listAcceptanceChecks.mockResolvedValue({ checks: [] });
    mocks.getTrace.mockResolvedValue({ requirements: [] });
    mocks.getMembers.mockResolvedValue([]);
    mocks.getTaskTestExecutions.mockResolvedValue({ executions: [] });
  });

  it('loads the subtask and lets the assigned developer start it', async () => {
    mocks.updateTask.mockResolvedValue({ ...subtask, status: 'in_progress' });
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Form pembayaran' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Mulai dikerjakan' }));

    await waitFor(() =>
      expect(mocks.updateTask).toHaveBeenCalledWith(workspaceId, subtaskId, {
        status: 'in_progress',
      }),
    );
  });

  it('saves a criterion check on the server and shows who checked it (AC-2.11)', async () => {
    mocks.getTrace.mockResolvedValue({
      requirements: [
        {
          requirement: { id: 'r1', code: 'REQ-1' },
          acceptanceCriteria: [{ id: 'a1', code: 'AC-1', text: 'Form tampil' }],
          implementingSubtasks: [{ id: subtaskId }],
        },
      ],
    });
    mocks.getTask.mockImplementation((_w: string, id: string) =>
      Promise.resolve(id === subtaskId ? { ...subtask, status: 'in_progress' } : parent),
    );
    mocks.setAcceptanceCheck.mockResolvedValue({
      checks: [
        {
          acceptanceCriterionId: 'a1',
          checkedBy: devId,
          checkedByName: 'Dev',
          checkedAt: '2026-10-28T01:00:00.000Z',
        },
      ],
    });
    renderPage();

    fireEvent.click(await screen.findByRole('checkbox'));
    await waitFor(() =>
      expect(mocks.setAcceptanceCheck).toHaveBeenCalledWith(workspaceId, subtaskId, 'a1', true),
    );
    expect(await screen.findByText('Dicek oleh Dev')).toBeInTheDocument();
  });

  it('locks criterion checks for the assigned Developer while the subtask is in QA review (UXP-5)', async () => {
    mocks.getTrace.mockResolvedValue({
      requirements: [
        {
          requirement: { id: 'r1', code: 'REQ-1' },
          acceptanceCriteria: [{ id: 'a1', code: 'AC-1', text: 'Form tampil' }],
          implementingSubtasks: [{ id: subtaskId }],
        },
      ],
    });
    mocks.getTask.mockImplementation((_w: string, id: string) =>
      Promise.resolve(id === subtaskId ? { ...subtask, status: 'in_review' } : parent),
    );
    renderPage();

    expect(await screen.findByRole('checkbox')).toBeDisabled();
    expect(screen.getByText(/Terkunci selama review QA\./)).toBeInTheDocument();
    expect(mocks.setAcceptanceCheck).not.toHaveBeenCalled();
  });

  it('shows QA Test Cases of its requirements read-only with the last result (AC-13)', async () => {
    mocks.getTrace.mockResolvedValue({
      requirements: [
        {
          requirement: { id: 'r1', code: 'REQ-001', title: 'Simpan pasien' },
          acceptanceCriteria: [{ id: 'a1', code: 'AC-1', text: 'Form tampil' }],
          implementingSubtasks: [{ id: subtaskId }],
        },
      ],
    });
    const testCase = (id: string, title: string, requirementIds: string[]) => ({
      id,
      title,
      status: 'active',
      requirementIds,
      steps: ['Buka form', 'Simpan'],
      preconditions: null,
      expectedResult: 'Pasien tersimpan',
    });
    mocks.getTaskTestExecutions.mockResolvedValue({
      executions: [
        {
          testCase: testCase('t1', 'TC-01 simpan valid', ['r1']),
          latestRun: { result: { status: 'passed' } },
          testRuns: [],
        },
        { testCase: testCase('t2', 'TC-02 nama kosong', ['r1']), latestRun: null, testRuns: [] },
        { testCase: testCase('t3', 'TC lain', ['r9']), latestRun: null, testRuns: [] },
      ],
    });
    renderPage();

    const section = await screen.findByRole('region', { name: 'Test Case QA' });
    expect(await screen.findByTestId('dev-test-case-summary')).toHaveTextContent(
      '2 Test Case · 1 Lulus',
    );
    expect(section).toHaveTextContent('REQ-001 · Simpan pasien');
    expect(section).toHaveTextContent('TC-01 simpan valid');
    expect(section).toHaveTextContent('Belum diuji');
    expect(section).not.toHaveTextContent('TC lain');
    expect(section.querySelector('button')).toBeNull();
  });

  it('shows an empty state when QA has no Test Case yet', async () => {
    renderPage();
    expect(
      await screen.findByText(/QA belum menulis Test Case untuk requirement subtask ini/),
    ).toBeInTheDocument();
  });

  it('restores saved checks after a reload', async () => {
    mocks.getTrace.mockResolvedValue({
      requirements: [
        {
          requirement: { id: 'r1', code: 'REQ-1' },
          acceptanceCriteria: [{ id: 'a1', code: 'AC-1', text: 'Form tampil' }],
          implementingSubtasks: [{ id: subtaskId }],
        },
      ],
    });
    mocks.listAcceptanceChecks.mockResolvedValue({
      checks: [
        {
          acceptanceCriterionId: 'a1',
          checkedBy: devId,
          checkedByName: 'Dev',
          checkedAt: '2026-10-28T01:00:00.000Z',
        },
      ],
    });
    renderPage();
    expect(await screen.findByRole('checkbox')).toBeChecked();
  });

  const showAs = (values: Partial<Task>) =>
    mocks.getTask.mockImplementation((_w: string, id: string) =>
      Promise.resolve(id === subtaskId ? { ...subtask, ...values } : parent),
    );

  it('starts the fix of returned work through in_progress (RFA-191)', async () => {
    showAs({ status: 'changes_requested', reviewNotes: 'Spasi di depan NIK' });
    mocks.updateTask.mockResolvedValue({ ...subtask, status: 'in_progress' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Mulai perbaikan' }));
    await waitFor(() =>
      expect(mocks.updateTask).toHaveBeenCalledWith(workspaceId, subtaskId, {
        status: 'in_progress',
      }),
    );
  });

  it.each(['po', 'admin', 'owner'])('lets %s approve work in review (RFA-190)', async (role) => {
    showAs({ status: 'in_review', assigneeId: 'other-dev' });
    mocks.updateTask.mockResolvedValue({ ...subtask, status: 'done' });
    renderPage(role);
    fireEvent.click(await screen.findByRole('button', { name: 'Setujui' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ya, setujui' }));
    await waitFor(() =>
      expect(mocks.updateTask).toHaveBeenCalledWith(workspaceId, subtaskId, { status: 'done' }),
    );
  });

  it.each([
    ['done', 'in_progress'],
    ['canceled', 'todo'],
  ] as const)('reopens %s work as %s with the reason (RFA-190)', async (from, to) => {
    showAs({ status: from, assigneeId: 'other-dev' });
    mocks.updateTask.mockResolvedValue({ ...subtask, status: to });
    renderPage('po');
    fireEvent.click(await screen.findByRole('button', { name: 'Buka kembali' }));
    fireEvent.change(screen.getByLabelText(/Alasan dibuka kembali/), {
      target: { value: 'Ganti pelaksana' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buka kembali Subtask' }));
    await waitFor(() =>
      expect(mocks.updateTask).toHaveBeenCalledWith(workspaceId, subtaskId, {
        status: to,
        reviewNotes: 'Ganti pelaksana',
      }),
    );
  });

  it('blocks self-approval for PO and Admin, as the server does', async () => {
    showAs({ status: 'in_review' });
    for (const role of ['po', 'admin']) {
      const { unmount } = renderPage(role);
      expect(await screen.findByText(/harus disetujui orang lain/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Setujui' })).not.toBeInTheDocument();
      unmount();
    }
    renderPage('owner');
    expect(await screen.findByRole('button', { name: 'Setujui' })).toBeInTheDocument();
  });

  it.each(['dev', 'qa'])('shows no Planner decision to %s', async (role) => {
    showAs({ status: 'in_review' });
    renderPage(role);
    expect(await screen.findByRole('heading', { name: 'Menunggu review QA' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Setujui' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Minta perbaikan' })).not.toBeInTheDocument();
  });

  it('is read-only for a developer who is not assigned', async () => {
    mocks.getTask.mockImplementation((_w: string, id: string) =>
      Promise.resolve(id === subtaskId ? { ...subtask, assigneeId: 'someone-else' } : parent),
    );
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Form pembayaran' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mulai dikerjakan' })).not.toBeInTheDocument();
  });

  it('renders forbidden and not-found states', async () => {
    mocks.getTask.mockRejectedValue(Object.assign(new Error('x'), { status: 403 }));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Akses subtask dibatasi' }),
    ).toBeInTheDocument();
    // F20: same-Workspace members are told it is their role or assignment, not another Workspace.
    expect(screen.getByText(/Peran atau penugasan Anda belum mengizinkan/)).toBeInTheDocument();
    expect(screen.queryByText(/Workspace yang tidak dapat Anda akses/)).not.toBeInTheDocument();
  });

  it('renders the not-found state for a missing subtask', async () => {
    mocks.getTask.mockRejectedValue(Object.assign(new Error('x'), { status: 404 }));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Subtask tidak ditemukan (404)' }),
    ).toBeInTheDocument();
  });

  it('displays ClickUp properties metadata and AC progress bar in SubtaskWorkView (Phase 5)', async () => {
    mocks.getTrace.mockResolvedValue({
      requirements: [
        {
          requirement: { id: 'r1', code: 'REQ-1' },
          acceptanceCriteria: [{ id: 'a1', code: 'AC-1', text: 'Form tampil' }],
          implementingSubtasks: [{ id: subtaskId }],
        },
      ],
    });
    mocks.getTask.mockImplementation((_w: string, id: string) =>
      Promise.resolve(id === subtaskId ? { ...subtask, effort: 'm' } : parent),
    );
    renderPage();

    const infoAside = await screen.findByLabelText('Info subtask');
    expect(infoAside).toHaveTextContent('FE');
    expect(infoAside).toHaveTextContent('M · Sedang');
    expect(infoAside).toHaveTextContent('0/1 AC');
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuemax', '1');
  });

  it('loads subtask activity into the ClickUp right-rail Aktivitas tab and renders hierarchy header (AC-1, AC-3)', async () => {
    mocks.listTaskActivity.mockResolvedValue({
      activities: [
        {
          id: 'act-1',
          taskId: subtaskId,
          workspaceId,
          actorId: devId,
          actorName: 'Dev',
          action: 'updated_status',
          metadataJson: { changes: { status: { from: 'todo', to: 'in_progress' } } },
          createdAt: '2026-10-02T03:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 50,
    });
    renderPage();

    expect(await screen.findByText('Subtask dari')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salin ID subtask/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Aktivitas/i }));
    const activityPanel = await screen.findByRole('tabpanel', { name: /Aktivitas/i });
    expect(activityPanel).toHaveTextContent('Dev');
  });
});
