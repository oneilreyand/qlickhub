import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type {
  ParentTaskDeliveryTrace,
  Task,
  TestCase,
  TestCaseVersionAcceptanceCriterionMapping,
} from '@qlick/contracts';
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
import { currentTestCaseVersion } from '../lib/utils/currentTestCaseVersion';
import { diffTestCaseDefinition } from '../lib/utils/testCaseDefinitionDiff';

type LoadFailure = { status?: number; message: string };

interface LoadedData {
  subtask: Task;
  trace: ParentTaskDeliveryTrace;
  testCase: TestCase;
  criterionIds: string[];
  /** AC yang sengaja dikecualikan; tetap dikirim saat pemetaan diganti supaya tidak hilang. */
  excluded: TestCaseVersionAcceptanceCriterionMapping[];
  /** Revisi draf yang AC-nya masih bisa dipilih; null = AC terkunci. */
  draftVersionId: string | null;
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
    notes: testCase.description ?? '',
  };
}

/**
 * Halaman ubah Test Case (`/tests/cases/:testCaseId/edit?subtaskId=`), QA-TEST-CASE-EDIT-SYNC.
 * Belum pernah dijalankan: definisi berubah di tempat. Sudah dijalankan: API membuat revisi baru
 * dan hasil lama perlu retest (QA-DESK-SIMPLIFY AC-5.1/AC-5.2). AC yang diuji hanya bisa dipilih
 * selama Test Case masih draf (TEST-CASE-DRAFT-AC).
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
  const [reloadToken, setReloadToken] = useState(0);
  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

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
          testManagementService.listTestCaseVersionCoverage(ws, testCaseId),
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
          excluded: (mappings?.mappings ?? [])
            .filter((mapping) => mapping.mappingStatus === 'excluded')
            .map(({ acceptanceCriterionId, mappingStatus, exclusionReason }) => ({
              acceptanceCriterionId,
              mappingStatus,
              exclusionReason,
            })),
          draftVersionId:
            testCase.status === 'draft' && version?.lifecycleStatus === 'draft' ? version.id : null,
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
  }, [activeWorkspaceId, isReady, reloadToken, subtaskId, testCaseId]);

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
    const patch = diffTestCaseDefinition(toEditorValues(data.testCase, data.criterionIds), values);
    const hasDefinitionChange = Object.keys(patch).length > 0;
    const hasCriteriaChange =
      data.draftVersionId !== null &&
      (values.criterionIds.length !== data.criterionIds.length ||
        values.criterionIds.some((id) => !data.criterionIds.includes(id)));
    if (!hasDefinitionChange && !hasCriteriaChange) {
      dispatch(enqueueSnackbar('Tidak ada perubahan untuk disimpan.', 'info'));
      returnTo();
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      // AC first: changing the definition of a draft makes a new revision that copies the mapping.
      if (hasCriteriaChange && data.draftVersionId) {
        await testManagementService.replaceTestCaseVersionAcceptanceCriteria(
          activeWorkspaceId,
          data.testCase.id,
          data.draftVersionId,
          [
            ...values.criterionIds.map((acceptanceCriterionId) => ({
              acceptanceCriterionId,
              mappingStatus: 'mapped' as const,
            })),
            ...data.excluded.filter(
              (item) => !values.criterionIds.includes(item.acceptanceCriterionId),
            ),
          ],
        );
      }
      if (hasDefinitionChange) {
        await testManagementService.updateTestCase(activeWorkspaceId, data.testCase.id, {
          ...patch,
          qaSubtaskId: data.subtask.id,
        });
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
        illustration={failure?.status === 404 ? 'lost' : 'error'}
        description="Test Case tidak dapat dimuat. Coba lagi, atau kembali ke Tugas Saya."
        resetErrorBoundary={reload}
        showHomeButton
        homeHref="/my-tasks"
        homeLabel="Kembali ke Tugas Saya"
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
      editableRequirementIds={data.draftVersionId ? data.testCase.requirementIds : undefined}
      hasRuns={data.hasRuns}
      canSubmit={canSubmit}
      isSaving={isSaving}
      error={saveError}
      onBack={returnTo}
      onSubmit={(values) => void handleSubmit(values)}
    />
  );
};
