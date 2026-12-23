import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ParentTaskDeliveryTrace, Task, TestCase } from '@qlick/contracts';
import { Skeleton } from '../components/ui/atoms/Skeleton';
import { AccessRestricted } from '../components/ui/organisms/AccessRestricted';
import { ErrorBoundaryFallback } from '../components/ui/organisms/ErrorBoundary';
import {
  TestCaseEditor,
  type TestCaseEditorValues,
} from '../components/ui/organisms/myTasks/TestCaseEditor';
import { taskService } from '../lib/api/taskService';
import { testManagementService } from '../lib/api/testManagementService';
import { traceabilityService } from '../lib/api/traceabilityService';
import { selectCurrentUserId } from '../store/authSlice';
import { selectActiveWorkspaceRole } from '../store/workspaceSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';
import { accessDeniedDescription } from '../lib/utils/accessCopy';
import {
  diffTestCaseDefinition,
  type TestCaseDefinitionPatch,
} from '../lib/utils/testCaseDefinitionDiff';
import { currentTestCaseVersion } from '../lib/utils/testCaseVersion';

type LoadFailure = { status?: number; message: string };

interface LoadedData {
  subtask: Task;
  trace: ParentTaskDeliveryTrace;
  testCase: TestCase;
  criterionIds: string[];
  /** False hanya untuk draf lama tanpa riwayat revisi; menyimpan definisi membuatnya. */
  hasVersion: boolean;
  hasRuns: boolean;
}

function toFailure(error: unknown): LoadFailure {
  return {
    status:
      typeof error === 'object' && error !== null && 'status' in error
        ? Number((error as { status: unknown }).status)
        : undefined,
    message: error instanceof Error ? error.message : 'Halaman tidak dapat dimuat.',
  };
}

function toEditorValues(testCase: TestCase, criterionIds: string[]): TestCaseEditorValues {
  return {
    title: testCase.title,
    criterionIds,
    scenarioKind: testCase.scenarioKind ?? 'positive',
    priority: testCase.priority ?? 'medium',
    criticalRisk: testCase.criticalRisk ?? false,
    preconditions: testCase.preconditions ?? '',
    testData: testCase.testData ?? '',
    steps: testCase.steps ?? [],
    expectedResult: testCase.expectedResult ?? '',
  };
}

/**
 * Halaman ubah Test Case (`/tests/cases/:testCaseId/edit?subtaskId=`), QA-TEST-CASE-EDIT-SYNC.
 * Belum pernah dijalankan: definisi berubah di tempat. Sudah dijalankan: API membuat revisi baru
 * dan hasil lama perlu retest (QA-DESK-SIMPLIFY AC-5.1/AC-5.2). Draf: AC yang diuji juga dipilih di
 * sini, karena pemetaan AC terkunci setelah Test Case aktif (ADR-057).
 */
export const TestCaseEditPage: React.FC = () => {
  const { testCaseId } = useParams<{ testCaseId: string }>();
  const [searchParams] = useSearchParams();
  const subtaskId = searchParams.get('subtaskId');
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector(selectCurrentUserId);
  const userRole = useAppSelector(selectActiveWorkspaceRole) || '';
  const { activeWorkspaceId, isInitialized } = useAppSelector((state) => state.workspace);
  const isReady = isInitialized && Boolean(activeWorkspaceId);

  const [data, setData] = useState<LoadedData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!isReady || !activeWorkspaceId) return undefined;
    if (!subtaskId || !testCaseId) {
      setIsLoading(false);
      return undefined;
    }
    const ws = activeWorkspaceId;
    let isCurrent = true;
    setIsLoading(true);
    setFailure(null);
    void (async () => {
      try {
        const subtask = await taskService.getTask(ws, subtaskId);
        if (!subtask.parentTaskId) {
          throw Object.assign(new Error('Bukan subtask.'), { status: 404 });
        }
        const [trace, testCase, executionWorkspace, versions] = await Promise.all([
          traceabilityService.getParentTaskDeliveryTrace(ws, subtask.parentTaskId),
          testManagementService.getTestCase(ws, testCaseId),
          testManagementService.getTaskTestExecutions(ws, subtask.id),
          testManagementService.listTestCaseVersionCoverage(ws, testCaseId).catch((error) => {
            if (toFailure(error).status === 404) return [];
            throw error;
          }),
        ]);
        const version = currentTestCaseVersion(testCase.status, versions);
        const mappings = version
          ? await testManagementService.listTestCaseVersionAcceptanceCriteria(
              ws,
              testCaseId,
              version.id,
            )
          : null;
        const execution = executionWorkspace.executions.find(
          (item) => item.testCase.id === testCaseId,
        );
        if (!isCurrent) return;
        setData({
          subtask,
          trace,
          testCase,
          criterionIds: (mappings?.mappings ?? [])
            .filter((mapping) => mapping.mappingStatus === 'mapped')
            .map((mapping) => mapping.acceptanceCriterionId),
          hasVersion: Boolean(version),
          hasRuns: Boolean(execution && (execution.latestRun || execution.testRuns.length > 0)),
        });
      } catch (error) {
        if (isCurrent) setFailure(toFailure(error));
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    })();
    return () => {
      isCurrent = false;
    };
  }, [activeWorkspaceId, isReady, subtaskId, testCaseId]);

  const returnTo = useCallback(() => {
    const candidate = (location.state as { returnTo?: unknown } | null)?.returnTo;
    if (typeof candidate === 'string' && candidate.startsWith('/')) {
      navigate(candidate);
      return;
    }
    navigate(subtaskId ? `/work/subtasks/${subtaskId}` : '/my-tasks');
  }, [location.state, navigate, subtaskId]);

  const handleSubmit = async (values: TestCaseEditorValues) => {
    if (!activeWorkspaceId || !data) return;
    const ws = activeWorkspaceId;
    const isDraft = data.testCase.status === 'draft';
    const patch: TestCaseDefinitionPatch & { requirementIds?: string[] } = diffTestCaseDefinition(
      toEditorValues(data.testCase, data.criterionIds),
      values,
    );
    const criteriaChanged =
      isDraft &&
      (values.criterionIds.length !== data.criterionIds.length ||
        values.criterionIds.some((id) => !data.criterionIds.includes(id)));
    if (criteriaChanged) {
      const requirementIds = data.trace.requirements
        .filter((node) =>
          node.acceptanceCriteria.some((criterion) => values.criterionIds.includes(criterion.id)),
        )
        .map((node) => node.requirement.id);
      const current = data.testCase.requirementIds;
      if (
        !data.hasVersion ||
        requirementIds.length !== current.length ||
        requirementIds.some((id) => !current.includes(id))
      ) {
        patch.requirementIds = requirementIds;
      }
    }
    const definitionChanged = Object.keys(patch).length > 0;
    if (!definitionChanged && !criteriaChanged) {
      dispatch(enqueueSnackbar('Tidak ada perubahan untuk disimpan.', 'info'));
      returnTo();
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      if (definitionChanged) {
        const saved = await testManagementService.updateTestCase(ws, data.testCase.id, {
          ...patch,
          qaSubtaskId: data.subtask.id,
        });
        // Bila langkah berikutnya gagal, simpan ulang tidak membuat revisi yang sama lagi.
        setData((current) => current && { ...current, testCase: saved, hasVersion: true });
      }
      if (criteriaChanged) {
        const versions = await testManagementService.listTestCaseVersionCoverage(
          ws,
          data.testCase.id,
        );
        const draft = currentTestCaseVersion('draft', versions);
        if (!draft) throw new Error('Revisi draf Test Case tidak ditemukan.');
        await testManagementService.replaceTestCaseVersionAcceptanceCriteria(
          ws,
          data.testCase.id,
          draft.id,
          values.criterionIds.map((acceptanceCriterionId) => ({
            acceptanceCriterionId,
            mappingStatus: 'mapped' as const,
          })),
        );
      }
      dispatch(
        enqueueSnackbar(
          data.hasRuns
            ? 'Revisi Test Case tersimpan; jalankan ulang untuk hasil baru.'
            : 'Perubahan Test Case tersimpan.',
          'success',
        ),
      );
      returnTo();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Perubahan Test Case gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isReady || isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4" aria-label="Memuat halaman ubah Test Case">
        <Skeleton className="h-5 w-48 rounded-lg" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (!subtaskId || !testCaseId) {
    return (
      <ErrorBoundaryFallback
        title="Subtask uji belum dipilih"
        description="Buka halaman ini dari subtask QA Anda di Tugas Saya."
        resetErrorBoundary={() => navigate('/my-tasks')}
        showHomeButton
      />
    );
  }
  if (failure?.status === 403) {
    return (
      <AccessRestricted
        title="Akses dibatasi"
        description={accessDeniedDescription('Test Case')}
        actionHref="/my-tasks"
      />
    );
  }
  if (failure || !data) {
    return (
      <ErrorBoundaryFallback
        error={failure ? new Error(failure.message) : undefined}
        title={
          failure?.status === 404 ? 'Test Case tidak ditemukan (404)' : 'Halaman tidak tersedia'
        }
        description="Test Case tidak dapat dimuat. Kembali ke subtask QA dan coba lagi."
        resetErrorBoundary={() => navigate('/my-tasks')}
        showHomeButton
      />
    );
  }

  const canSubmit =
    userRole.toLowerCase() === 'qa' &&
    data.subtask.deliveryArea === 'qa' &&
    Boolean(currentUserId) &&
    data.subtask.assigneeId === currentUserId;

  return (
    <TestCaseEditor
      mode="edit"
      subtask={data.subtask}
      requirements={data.trace.requirements}
      initialValues={toEditorValues(data.testCase, data.criterionIds)}
      criteriaLocked={data.testCase.status !== 'draft'}
      description={data.testCase.description}
      hasRuns={data.hasRuns}
      canSubmit={canSubmit}
      isSaving={isSaving}
      error={saveError}
      onBack={returnTo}
      onSubmit={(values) => void handleSubmit(values)}
    />
  );
};
