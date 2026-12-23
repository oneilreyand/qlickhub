import type { WorkspaceItem } from '../../lib/api/workspaceService';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '@qlick/contracts';
import { SubtaskWorkPage } from '../SubtaskWorkPage';
import authReducer from '../../store/authSlice';
import workspaceReducer from '../../store/workspaceSlice';
import taskReducer from '../../store/taskSlice';
import uiReducer from '../../store/uiSlice';

const mocks = vi.hoisted(() => ({
  getDeveloperReadiness: vi.fn(),
  getTask: vi.fn(),
  listTaskComments: vi.fn(),
  listTaskActivity: vi.fn(),
  listSubtasks: vi.fn(),
  getTrace: vi.fn(),
  getExecutions: vi.fn(),
  listCycles: vi.fn(),
  listVersions: vi.fn(),
  listMappings: vi.fn(),
  deleteTestCase: vi.fn(),
  updateTestCase: vi.fn(),
  getQaWorkflowSummary: vi.fn(),
  updateTask: vi.fn(),
  completeQaReview: vi.fn(),
}));

vi.mock('../../lib/api/taskService', () => ({
  taskService: {
    getTask: (...a: unknown[]) => mocks.getTask(...a),
    listTaskComments: (...a: unknown[]) => mocks.listTaskComments(...a),
    listTaskActivity: (...a: unknown[]) => mocks.listTaskActivity(...a),
    listSubtasks: (...a: unknown[]) => mocks.listSubtasks(...a),
    updateTask: (...a: unknown[]) => mocks.updateTask(...a),
    completeQaReview: (...a: unknown[]) => mocks.completeQaReview(...a),
  },
}));
vi.mock('../../components/ui/organisms/ReleaseAssurancePanel', () => ({
  ReleaseAssurancePanel: () => <div>Panel Persetujuan QA</div>,
}));
vi.mock('../../lib/api/traceabilityService', () => ({
  traceabilityService: { getParentTaskDeliveryTrace: (...a: unknown[]) => mocks.getTrace(...a) },
}));
vi.mock('../../lib/api/testManagementService', () => ({
  testManagementService: {
    getDeveloperReadiness: (...a: unknown[]) => mocks.getDeveloperReadiness(...a),
    getTaskTestExecutions: (...a: unknown[]) => mocks.getExecutions(...a),
    listQaTestCycles: (...a: unknown[]) => mocks.listCycles(...a),
    listTestCaseVersionCoverage: (...a: unknown[]) => mocks.listVersions(...a),
    listTestCaseVersionAcceptanceCriteria: (...a: unknown[]) => mocks.listMappings(...a),
    deleteTestCase: (...a: unknown[]) => mocks.deleteTestCase(...a),
    updateTestCase: (...a: unknown[]) => mocks.updateTestCase(...a),
    getQaWorkflowSummary: (...a: unknown[]) => mocks.getQaWorkflowSummary(...a),
  },
}));

const workspaceId = '10000000-0000-4000-8000-000000000001';
const parentId = '10000000-0000-4000-8000-000000000002';
const qaSubtaskId = '10000000-0000-4000-8000-000000000003';
const devSubtaskId = '10000000-0000-4000-8000-000000000004';
const qaId = '10000000-0000-4000-8000-000000000098';
const devId = '10000000-0000-4000-8000-000000000099';

const parent = { id: parentId, workspaceId, title: 'Checkout', status: 'in_progress' } as Task;
const qaSubtask = {
  id: qaSubtaskId,
  workspaceId,
  parentTaskId: parentId,
  title: 'Uji pembayaran',
  deliveryArea: 'qa',
  status: 'in_progress',
  assigneeId: qaId,
  updatedAt: '2026-10-01T08:00:00.000Z',
} as Task;
const devSubtask = {
  id: devSubtaskId,
  workspaceId,
  parentTaskId: parentId,
  title: 'Form pembayaran',
  deliveryArea: 'backend',
  status: 'in_review',
  assigneeId: devId,
  updatedAt: '2026-10-01T06:15:00.000Z',
} as Task;

function RunProbe() {
  const location = useLocation();
  return <div>run:{`${location.pathname}${location.search}`}</div>;
}

function renderPage(role = 'qa', userId = qaId, accountRole: string = role) {
  const store = configureStore({
    reducer: { auth: authReducer, workspace: workspaceReducer, task: taskReducer, ui: uiReducer },
    preloadedState: {
      auth: {
        currentUser: {
          id: userId,
          email: 'qa@example.test',
          name: 'QA',
          role: accountRole,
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
        members: [
          { userId: devId, user: { name: 'Bima', email: 'bima@example.test' } },
          { userId: qaId, user: { name: 'Sari', email: 'sari@example.test' } },
        ] as unknown as [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized: true,
        error: null,
      },
    },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/work/subtasks/${qaSubtaskId}`]}>
        <Routes>
          <Route path="/work/subtasks/:subtaskId" element={<SubtaskWorkPage />} />
          <Route path="/tests/cases/:testCaseId/run" element={<RunProbe />} />
          <Route path="/tests/cases/new" element={<RunProbe />} />
          <Route path="/tests/cases/:testCaseId/edit" element={<RunProbe />} />
          <Route path="/my-tasks" element={<div>Tugas Saya destination</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

describe('SubtaskWorkPage for a QA subtask (AC-3.7)', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((m) => m.mockReset());
    mocks.getDeveloperReadiness.mockResolvedValue({
      scope: 'feature',
      total: 1,
      ready: 1,
      isReadyToTest: true,
      pending: [],
    });
    mocks.getTask.mockImplementation((_w: string, id: string) =>
      Promise.resolve(id === qaSubtaskId ? qaSubtask : parent),
    );
    mocks.listSubtasks.mockResolvedValue({ tasks: [qaSubtask, devSubtask] });
    mocks.getTrace.mockResolvedValue({
      requirements: [
        {
          requirement: { id: 'req-1', code: 'REQ-1' },
          acceptanceCriteria: [{ id: 'ac-1', code: 'AC-1.1', text: 'a' }],
          implementingSubtasks: [qaSubtask, devSubtask],
        },
      ],
    });
    mocks.listTaskComments.mockImplementation((_w: string, id: string) =>
      Promise.resolve({
        comments:
          id === devSubtaskId
            ? [
                {
                  id: 'c1',
                  authorId: devId,
                  body: 'Siap diuji, fixture tersedia.',
                  createdAt: '2026-10-01T06:14:00.000Z',
                },
              ]
            : [],
      }),
    );
    mocks.getExecutions.mockResolvedValue({
      executions: [
        {
          testCase: {
            id: 'tc-1',
            title: 'Bayar dengan kartu',
            status: 'active',
            createdAt: '2026-10-01T07:00:00.000Z',
            requirementIds: ['req-1'],
            createdBy: qaId,
          },
          latestRun: null,
          testRuns: [],
          acceptanceCriterionIds: ['ac-1'],
        },
      ],
    });
    mocks.listCycles.mockResolvedValue([
      { id: 'cy-1', status: 'in_progress', build: 'b1', environment: 'staging' },
    ]);
    mocks.listTaskActivity.mockResolvedValue({ activities: [], total: 0, page: 1 });
    mocks.getQaWorkflowSummary.mockResolvedValue({
      qaSubtaskId,
      nextAction: { code: 'execute_test_cases', label: 'Jalankan Test Case' },
    });
  });

  it('lets QA approve tested Developer work, then complete the QA subtask (E2E-SDLC-FLOW)', async () => {
    mocks.getQaWorkflowSummary.mockResolvedValue({
      qaSubtaskId,
      nextAction: { code: 'complete_qa_subtask', label: 'Selesaikan Eksekusi QA' },
    });
    mocks.updateTask.mockImplementation((_w: string, id: string, input: { status: string }) =>
      Promise.resolve({ ...(id === qaSubtaskId ? qaSubtask : devSubtask), status: input.status }),
    );
    mocks.completeQaReview.mockResolvedValue({
      qaSubtask: { ...qaSubtask, status: 'done' },
      approvedSubtasks: [],
    });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Setujui Form pembayaran' }));
    await waitFor(() =>
      expect(mocks.updateTask).toHaveBeenCalledWith(workspaceId, devSubtaskId, { status: 'done' }),
    );
    const complete = await screen.findByRole('button', { name: 'Selesaikan Eksekusi QA' });
    fireEvent.click(complete);
    await waitFor(() =>
      expect(mocks.completeQaReview).toHaveBeenCalledWith(workspaceId, qaSubtaskId, []),
    );
  });

  it('approves all tested Developer work and completes QA in one call (P7, AC-15)', async () => {
    mocks.getQaWorkflowSummary.mockResolvedValue({
      qaSubtaskId,
      nextAction: { code: 'complete_qa_subtask', label: 'Selesaikan Eksekusi QA' },
    });
    mocks.completeQaReview.mockResolvedValue({
      qaSubtask: { ...qaSubtask, status: 'done' },
      approvedSubtasks: [{ ...devSubtask, status: 'done' }],
    });
    renderPage();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Setujui semua & selesaikan eksekusi' }),
    );
    await waitFor(() =>
      expect(mocks.completeQaReview).toHaveBeenCalledWith(workspaceId, qaSubtaskId, [devSubtaskId]),
    );
    expect(mocks.updateTask).not.toHaveBeenCalled();
  });

  it('hides the completion action until the QA gate allows it', async () => {
    renderPage();
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Selesaikan Eksekusi QA' }),
    ).not.toBeInTheDocument();
  });

  it('shows the QA work page with handoff, Test Cases, AC codes, and status panel', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Uji pembayaran' })).toBeInTheDocument();
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    expect(await screen.findByText('TC-01 · AC-1.1')).toBeInTheDocument();
    expect(await screen.findByText('Siap diuji, fixture tersedia.')).toBeInTheDocument();
    expect(screen.getByText(/Bima \(BE\) mengirim ke QA/)).toBeInTheDocument();
    expect(screen.getByText('staging · b1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kirim ke QA' })).not.toBeInTheDocument();
  });

  it('shows Tahap Siapkan and disables Lulus/Gagal while a developer subtask is unfinished (AC-3.15)', async () => {
    mocks.listSubtasks.mockResolvedValue({
      tasks: [
        qaSubtask,
        devSubtask,
        { ...devSubtask, id: 'dev-2', status: 'in_progress', title: 'UI pembayaran' },
      ],
    });
    mocks.getDeveloperReadiness.mockResolvedValue({
      scope: 'requirement',
      total: 2,
      ready: 1,
      isReadyToTest: false,
      pending: [{ id: 'dev-2', title: 'UI pembayaran', status: 'in_progress' }],
    });
    renderPage();
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    expect(
      await screen.findByText(/Menunggu Developer: 1 dari 2 subtask Developer/),
    ).toBeInTheDocument();
    expect(screen.getByText(/untuk requirement subtask QA ini/)).toBeInTheDocument();
    expect(mocks.getDeveloperReadiness).toHaveBeenCalledWith(workspaceId, qaSubtaskId);
    expect(screen.getByRole('button', { name: 'Gagal' })).toBeDisabled();
  });

  it('opens the run page with the chosen result and the subtask in the URL', async () => {
    renderPage();
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Gagal' }));
    expect(
      await screen.findByText(`run:/tests/cases/tc-1/run?subtaskId=${qaSubtaskId}&hasil=failed`),
    ).toBeInTheDocument();
  });

  it('opens the add page from the + Test Case button', async () => {
    renderPage();
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Test Case' }));
    expect(
      await screen.findByText(`run:/tests/cases/new?subtaskId=${qaSubtaskId}`),
    ).toBeInTheDocument();
  });

  it('follows the Workspace role, not the account role, for the assigned QA', async () => {
    renderPage('qa', qaId, 'dev');
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Test Case' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Impor spreadsheet' })).toBeInTheDocument();
    expect(screen.queryByText('Hanya melihat')).not.toBeInTheDocument();
  });

  it('explains why a non-QA viewer only reads the QA work page', async () => {
    renderPage('dev', 'someone-else', 'qa');
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    expect(screen.getByText('Hanya melihat')).toBeInTheDocument();
    expect(screen.getByText(/Peran Anda di workspace ini bukan QA/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Test Case' })).not.toBeInTheDocument();
  });

  it('opens the spreadsheet import wizard on the QA work page', async () => {
    renderPage();
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Impor spreadsheet' }));
    expect((await screen.findAllByText(/Impor Test Case/i)).length).toBeGreaterThan(0);
  });

  it('deletes an unexecuted Test Case after confirmation', async () => {
    mocks.deleteTestCase.mockImplementation(async () => {
      // After the delete the server no longer lists the Test Case.
      mocks.getExecutions.mockResolvedValue({
        executions: [],
      });
    });
    renderPage();
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    const callsBefore = mocks.getExecutions.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Hapus Test Case Bayar dengan kartu' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Hapus Test Case' }));
    await waitFor(() => expect(mocks.deleteTestCase).toHaveBeenCalledWith(workspaceId, 'tc-1'));
    await waitFor(() => expect(screen.queryByText('Bayar dengan kartu')).not.toBeInTheDocument());
    // QA-TEST-CASE-EDIT-SYNC: the page reloads from the server so the gate panel updates too.
    await waitFor(() => expect(mocks.getExecutions.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('opens the activity drawer', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Aktivitas' }));
    await waitFor(() => expect(mocks.listTaskActivity).toHaveBeenCalled());
  });

  it('is read-only for a non-assigned viewer', async () => {
    renderPage('owner', 'someone-else');
    expect(await screen.findByText('Bayar dengan kartu')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Test Case' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ubah Test Case Bayar dengan kartu' }),
    ).not.toBeInTheDocument();
  });

  it('lets the assigned QA open the edit page for a Test Case', async () => {
    renderPage();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ubah Test Case Bayar dengan kartu' }),
    );
    expect(
      await screen.findByText(`run:/tests/cases/tc-1/edit?subtaskId=${qaSubtaskId}`),
    ).toBeInTheDocument();
  });

  describe('AC of each Test Case (TEST-CASE-LIST-REQUESTS)', () => {
    const drafts = (acceptanceCriterionIds: string[], count = 1) => ({
      executions: Array.from({ length: count }, (_, index) => ({
        testCase: {
          id: `tc-${index}`,
          title: `Draf ${index}`,
          status: 'draft',
          createdAt: `2026-10-01T07:00:${String(index).padStart(2, '0')}.000Z`,
          requirementIds: ['req-1'],
          createdBy: qaId,
        },
        latestRun: null,
        testRuns: [],
        acceptanceCriterionIds,
      })),
    });
    const activateButton = (index = 0) =>
      screen.findByRole('button', { name: `Aktifkan Test Case Draf ${index}` });

    it('reads the AC of 16 Test Cases from the list, without a request per Test Case', async () => {
      mocks.getExecutions.mockResolvedValue(drafts(['ac-1'], 16));
      renderPage();
      expect(await screen.findByText('TC-01 · AC-1.1')).toBeInTheDocument();
      expect(screen.getByText('TC-16 · AC-1.1')).toBeInTheDocument();
      expect(mocks.getExecutions).toHaveBeenCalledTimes(1);
      expect(mocks.listCycles).toHaveBeenCalledTimes(1);
      expect(mocks.listVersions).not.toHaveBeenCalled();
      expect(mocks.listMappings).not.toHaveBeenCalled();
    });

    it('asks only for what changed after activating a draft', async () => {
      mocks.getExecutions.mockResolvedValue(drafts(['ac-1'], 16));
      mocks.updateTestCase.mockResolvedValue({});
      renderPage();
      const button = await activateButton(3);
      await waitFor(() => expect(mocks.getQaWorkflowSummary).toHaveBeenCalledTimes(1));
      fireEvent.click(button);
      await waitFor(() =>
        expect(mocks.updateTestCase).toHaveBeenCalledWith(workspaceId, 'tc-3', {
          status: 'active',
          qaSubtaskId,
        }),
      );
      // The list, the QA summary and the approval panel follow the change.
      await waitFor(() => expect(mocks.getExecutions).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(mocks.getQaWorkflowSummary).toHaveBeenCalledTimes(2));
      expect(mocks.updateTestCase).toHaveBeenCalledTimes(1);
      expect(mocks.listCycles).toHaveBeenCalledTimes(1);
      expect(mocks.getDeveloperReadiness).toHaveBeenCalledTimes(1);
      expect(mocks.listVersions).not.toHaveBeenCalled();
      expect(mocks.listMappings).not.toHaveBeenCalled();
    });

    it('keeps Aktifkan off for a draft without AC, even when the AC codes are unknown', async () => {
      mocks.getTrace.mockRejectedValue(new Error('offline'));
      mocks.getExecutions.mockResolvedValue(drafts([]));
      renderPage();
      expect(await activateButton()).toBeDisabled();
    });

    it('does not call a mapped draft "without AC" while the AC codes are unknown', async () => {
      mocks.getTrace.mockRejectedValue(new Error('offline'));
      mocks.getExecutions.mockResolvedValue(drafts(['ac-1']));
      renderPage();
      expect(await activateButton()).toBeEnabled();
      expect(screen.queryByText(/Pilih AC yang diuji lewat Ubah/)).not.toBeInTheDocument();
    });

    it('keeps the Test Cases on screen when only the test cycles fail to load', async () => {
      mocks.getExecutions.mockResolvedValue(drafts(['ac-1']));
      mocks.listCycles.mockRejectedValue(new Error('Siklus uji gagal dimuat'));
      renderPage();
      expect(await screen.findByText('TC-01 · AC-1.1')).toBeInTheDocument();
      expect(await screen.findByText('Siklus uji gagal dimuat')).toBeInTheDocument();
    });

    it('shows the server message when it refuses the activation', async () => {
      mocks.getExecutions.mockResolvedValue(drafts(['ac-1']));
      mocks.updateTestCase.mockRejectedValue(new Error('Pilih minimal satu AC.'));
      const store = renderPage();
      fireEvent.click(await activateButton());
      await waitFor(() =>
        expect(store.getState().ui.notifications.map((item) => item.message)).toContain(
          'Pilih minimal satu AC.',
        ),
      );
      expect(await activateButton()).toBeEnabled();
    });
  });

  it('renders QA test execution summary counts and pass progress bar (Phase 5)', async () => {
    renderPage();
    const summarySection = await screen.findByRole('region', {
      name: 'Ringkasan progres pengujian',
    });
    expect(summarySection).toHaveTextContent('0 Lulus');
    expect(summarySection).toHaveTextContent('1 Belum diuji');
    expect(summarySection.querySelector('[role="progressbar"]')).toHaveAttribute(
      'aria-valuemax',
      '1',
    );
  });
});
