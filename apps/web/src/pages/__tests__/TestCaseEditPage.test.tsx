import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceItem } from '../../lib/api/workspaceService';
import { TestCaseEditPage } from '../TestCaseEditPage';
import authReducer from '../../store/authSlice';
import workspaceReducer from '../../store/workspaceSlice';
import uiReducer from '../../store/uiSlice';

const m = vi.hoisted(() => ({
  getTask: vi.fn(),
  getTrace: vi.fn(),
  getTestCase: vi.fn(),
  getExecutions: vi.fn(),
  listVersions: vi.fn(),
  listMappings: vi.fn(),
  replaceAc: vi.fn(),
  updateTestCase: vi.fn(),
}));

vi.mock('../../lib/api/taskService', () => ({
  taskService: { getTask: (...a: unknown[]) => m.getTask(...a) },
}));
vi.mock('../../lib/api/traceabilityService', () => ({
  traceabilityService: { getParentTaskDeliveryTrace: (...a: unknown[]) => m.getTrace(...a) },
}));
vi.mock('../../lib/api/testManagementService', () => ({
  testManagementService: {
    getTestCase: (...a: unknown[]) => m.getTestCase(...a),
    getTaskTestExecutions: (...a: unknown[]) => m.getExecutions(...a),
    listTestCaseVersionCoverage: (...a: unknown[]) => m.listVersions(...a),
    listTestCaseVersionAcceptanceCriteria: (...a: unknown[]) => m.listMappings(...a),
    replaceTestCaseVersionAcceptanceCriteria: (...a: unknown[]) => m.replaceAc(...a),
    updateTestCase: (...a: unknown[]) => m.updateTestCase(...a),
  },
}));

const ws = '10000000-0000-4000-8000-000000000001';
const me = '10000000-0000-4000-8000-000000000099';
const draft = {
  id: 'tc-1',
  title: 'AC-A01',
  description: 'Given harga naik',
  status: 'draft',
  scenarioKind: 'positive',
  priority: 'medium',
  steps: [],
  requirementIds: ['r1'],
};

function renderPage() {
  const store = configureStore({
    reducer: { auth: authReducer, workspace: workspaceReducer, ui: uiReducer },
    preloadedState: {
      auth: {
        currentUser: {
          id: me,
          email: 'qa@example.test',
          name: 'QA',
          role: 'qa',
          onboardingCompletedAt: '2026-08-23T00:00:00.000Z',
        },
        isAuthenticated: true,
        showOnboardingModal: false,
        status: 'succeeded' as const,
        error: null,
      },
      workspace: {
        workspaces: [{ id: ws, name: 'Workspace', role: 'qa' } as unknown as WorkspaceItem],
        activeWorkspaceId: ws,
        members: [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized: true,
        error: null,
      },
    },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/tests/cases/tc-1/edit?subtaskId=qa-sub-1']}>
        <Routes>
          <Route path="/tests/cases/:testCaseId/edit" element={<TestCaseEditPage />} />
          <Route path="/work/subtasks/:subtaskId" element={<div>Halaman kerja QA</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

const save = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }));
  expect(await screen.findByText('Halaman kerja QA')).toBeInTheDocument();
};

describe('TestCaseEditPage (TEST-CASE-DRAFT-AC)', () => {
  beforeEach(() => {
    Object.values(m).forEach((fn) => fn.mockReset());
    m.getTask.mockResolvedValue({
      id: 'qa-sub-1',
      workspaceId: ws,
      parentTaskId: 'feature-1',
      title: 'Uji komisi',
      deliveryArea: 'qa',
      assigneeId: me,
    });
    m.getTrace.mockResolvedValue({
      requirements: [
        {
          requirement: { id: 'r1', code: 'REQ-042', title: 'Komisi' },
          acceptanceCriteria: [
            { id: 'a1', code: 'AC-1', text: 'Modal tampil', status: 'active' },
            { id: 'a2', code: 'AC-2', text: 'Harga tersimpan', status: 'active' },
          ],
          testCases: [],
        },
      ],
    });
    m.getTestCase.mockResolvedValue(draft);
    m.getExecutions.mockResolvedValue({ executions: [] });
    m.listVersions.mockResolvedValue([{ id: 'v1', lifecycleStatus: 'draft', mappedCount: 0 }]);
    m.listMappings.mockResolvedValue({ mappings: [] });
    m.replaceAc.mockResolvedValue({ mappings: [] });
    m.updateTestCase.mockResolvedValue({});
  });

  it('saves the chosen AC on the draft revision before the definition, keeping excluded AC', async () => {
    m.listMappings.mockResolvedValue({
      mappings: [
        {
          acceptanceCriterionId: 'a2',
          mappingStatus: 'excluded',
          exclusionReason: 'Diuji terpisah',
          mappedBy: me,
          mappedAt: '2026-12-22T00:00:00.000Z',
        },
      ],
    });
    renderPage();
    expect(await screen.findByLabelText('Catatan')).toHaveValue('Given harga naik');
    fireEvent.click(screen.getByRole('button', { name: 'REQ-042 AC-1' }));
    fireEvent.change(screen.getByLabelText('Hasil yang diharapkan'), {
      target: { value: 'Modal tampil' },
    });
    await save();
    expect(m.replaceAc).toHaveBeenCalledWith(ws, 'tc-1', 'v1', [
      { acceptanceCriterionId: 'a1', mappingStatus: 'mapped' },
      {
        acceptanceCriterionId: 'a2',
        mappingStatus: 'excluded',
        exclusionReason: 'Diuji terpisah',
      },
    ]);
    expect(m.updateTestCase).toHaveBeenCalledWith(ws, 'tc-1', {
      expectedResult: 'Modal tampil',
      qaSubtaskId: 'qa-sub-1',
    });
    expect(m.replaceAc.mock.invocationCallOrder[0]!).toBeLessThan(
      m.updateTestCase.mock.invocationCallOrder[0]!,
    );
  });

  it('saves only the AC when nothing else changed', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'REQ-042 AC-2' }));
    await save();
    expect(m.replaceAc).toHaveBeenCalledTimes(1);
    expect(m.updateTestCase).not.toHaveBeenCalled();
  });

  it('never changes the AC of an active Test Case', async () => {
    m.getTestCase.mockResolvedValue({ ...draft, status: 'active' });
    m.listVersions.mockResolvedValue([{ id: 'v1', lifecycleStatus: 'active', mappedCount: 1 }]);
    m.listMappings.mockResolvedValue({
      mappings: [{ acceptanceCriterionId: 'a1', mappingStatus: 'mapped' }],
    });
    renderPage();
    expect(await screen.findByRole('button', { name: 'REQ-042 AC-1' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Judul'), { target: { value: 'AC-A01 baru' } });
    await save();
    await waitFor(() => expect(m.updateTestCase).toHaveBeenCalledTimes(1));
    expect(m.replaceAc).not.toHaveBeenCalled();
  });

  it('loads the same page again from Coba Lagi (TEST-CASE-LIST-REQUESTS)', async () => {
    m.getTestCase.mockRejectedValueOnce(new Error('Terlalu banyak permintaan'));
    renderPage();
    expect(await screen.findByText('Halaman tidak tersedia')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(await screen.findByLabelText('Judul')).toHaveValue('AC-A01');
    expect(m.getTestCase).toHaveBeenCalledTimes(2);
  });
});
