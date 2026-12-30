import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type {
  BugActivity,
  BugRetestHistory,
  BugScope,
  BugWithContext,
  TriageBugInput,
  UpdateBugProductionFollowUpInput,
} from '@qlick/contracts';
import { Skeleton } from '../components/ui/atoms/Skeleton';
import { AccessRestricted } from '../components/ui/organisms/AccessRestricted';
import { ErrorBoundaryFallback } from '../components/ui/organisms/ErrorBoundary';
import { BugWorkView, type BugResolveValues } from '../components/ui/organisms/myTasks/BugWorkView';
import { BugTriagePanel, type BugTriageOption } from '../components/ui/organisms/BugTriagePanel';
import {
  ProductionBugFollowUpPanel,
  type FollowUpTestCaseOption,
} from '../components/ui/organisms/ProductionBugFollowUpPanel';
import { bugService } from '../lib/api/bugService';
import { testManagementService } from '../lib/api/testManagementService';
import { getTestCaseRunPath } from '../lib/utils/taskRoutes';
import { selectCurrentUserId } from '../store/authSlice';
import { fetchMembers, selectActiveWorkspaceRole } from '../store/workspaceSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';
import { accessDeniedDescription } from '../lib/utils/accessCopy';
import { getBackLabel } from '../lib/utils/sectionLabel';

const RETEST_NEEDS_TEST_RESULT =
  'Bug ini tidak berasal dari hasil uji, jadi belum bisa di-retest. Statusnya tetap Menunggu retest.';

function toFailure(error: unknown): { status?: number; message: string } {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : undefined;
  return { status, message: error instanceof Error ? error.message : 'Bug tidak dapat dimuat' };
}

/**
 * Halaman kerja Bug: menggantikan drawer "Detail Bug". Developer mengerjakan dan mengirim
 * perbaikan; QA memulai retest dari sini; peran lain hanya melihat.
 */
export const BugWorkPage: React.FC = () => {
  const { bugId } = useParams<{ bugId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector(selectCurrentUserId);
  const userRole = (useAppSelector(selectActiveWorkspaceRole) || '').toLowerCase();
  const { activeWorkspaceId, isInitialized, members } = useAppSelector((state) => state.workspace);
  const isReady = isInitialized && Boolean(activeWorkspaceId);

  const [bug, setBug] = useState<BugWithContext | null>(null);
  const [history, setHistory] = useState<BugRetestHistory | null>(null);
  const [activity, setActivity] = useState<BugActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failure, setFailure] = useState<{ status?: number; message: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (activeWorkspaceId) void dispatch(fetchMembers(activeWorkspaceId));
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    let isCurrent = true;
    if (!isReady || !activeWorkspaceId || !bugId) return undefined;
    setFailure(null);
    Promise.all([
      bugService.getBug(activeWorkspaceId, bugId),
      bugService.getRetestHistory(activeWorkspaceId, bugId).catch(() => null),
      bugService.listBugActivity(activeWorkspaceId, bugId).catch(() => []),
    ])
      .then(([loadedBug, loadedHistory, loadedActivity]) => {
        if (!isCurrent) return;
        setBug(loadedBug);
        setHistory(loadedHistory);
        setActivity(loadedActivity);
        setIsLoading(false);
      })
      .catch((error) => {
        if (!isCurrent) return;
        setFailure(toFailure(error));
        setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [isReady, activeWorkspaceId, bugId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // BUG-SOURCES BI-P2: QA/Owner/Admin triage findings that wait in `needs_triage`.
  const canTriage = ['qa', 'owner', 'admin'].includes(userRole) && bug?.status === 'needs_triage';
  const [triageRequirements, setTriageRequirements] = useState<BugTriageOption[]>([]);
  const [duplicateCandidates, setDuplicateCandidates] = useState<BugTriageOption[]>([]);
  const [followUpTestCases, setFollowUpTestCases] = useState<FollowUpTestCaseOption[]>([]);
  const isProductionBug = bug?.source === 'production' || bug?.source === 'user_ticket';
  const canEditFollowUp = ['qa', 'owner', 'admin'].includes(userRole) && isProductionBug;
  useEffect(() => {
    let isCurrent = true;
    if (!isProductionBug || !activeWorkspaceId || !bug) return undefined;
    testManagementService
      .listTestCases(activeWorkspaceId)
      .then((cases) => {
        if (!isCurrent) return;
        setFollowUpTestCases(
          cases.map((tc) => ({
            id: tc.id,
            label: tc.externalReference ? `${tc.externalReference} · ${tc.title}` : tc.title,
          })),
        );
      })
      .catch(() => {
        if (!isCurrent) return;
        setFollowUpTestCases([]);
      });
    return () => {
      isCurrent = false;
    };
  }, [isProductionBug, activeWorkspaceId, bug]);
  useEffect(() => {
    let isCurrent = true;
    if (!canTriage || !activeWorkspaceId || !bug) return undefined;
    Promise.all([
      // Triage options come from the Bug, not the Feature, so a QA outside the Feature (AUTH-013)
      // still sees the Requirements it may pick.
      bugService.getTriageOptions(activeWorkspaceId, bug.id),
      bugService.listBugs(activeWorkspaceId, { featureTaskId: bug.featureTaskId }),
    ])
      .then(([options, featureBugs]) => {
        if (!isCurrent) return;
        setTriageRequirements(
          options.requirements.map((requirement) => ({
            id: requirement.id,
            label: `${requirement.code} · ${requirement.title}`,
          })),
        );
        setDuplicateCandidates(
          featureBugs
            .filter(
              (candidate) =>
                candidate.id !== bug.id &&
                candidate.status !== 'needs_triage' &&
                candidate.status !== 'rejected',
            )
            .map((candidate) => ({ id: candidate.id, label: candidate.title })),
        );
      })
      .catch(() => {
        if (!isCurrent) return;
        setTriageRequirements([]);
        setDuplicateCandidates([]);
      });
    return () => {
      isCurrent = false;
    };
  }, [canTriage, activeWorkspaceId, bug]);

  const returnTo = useMemo(() => {
    const candidate = (location.state as { returnTo?: unknown } | null)?.returnTo;
    return typeof candidate === 'string' && candidate.startsWith('/') ? candidate : '/my-tasks';
  }, [location.state]);
  const returnState = (location.state as { returnState?: unknown } | null)?.returnState;

  const memberName = useCallback(
    (userId: string) => {
      const member = members.find((item) => item.userId === userId);
      return member?.user?.name || member?.user?.email || undefined;
    },
    [members],
  );

  const run = async (action: () => Promise<void>, successMessage?: string) => {
    setIsBusy(true);
    setActionError(null);
    try {
      await action();
      if (successMessage) dispatch(enqueueSnackbar(successMessage, 'success'));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Aksi gagal dijalankan');
      throw error;
    } finally {
      setIsBusy(false);
    }
  };

  const handleStart = () => {
    if (!activeWorkspaceId || !bug) return;
    void run(async () => {
      await bugService.updateBug(activeWorkspaceId, bug.id, { status: 'in_progress' });
      reload();
    }, 'Bug mulai dikerjakan').catch(() => undefined);
  };

  // QA-012: QA/Owner/Admin set or change a Bug's release scope (older Bugs have none yet).
  const handleSetScope = async (scope: BugScope) => {
    if (!activeWorkspaceId || !bug) return;
    await run(async () => {
      await bugService.updateBug(activeWorkspaceId, bug.id, { scope });
      reload();
    }, 'Scope bug disimpan');
  };

  const handleResolve = async (values: BugResolveValues) => {
    if (!activeWorkspaceId || !bug) return;
    const evidenceUrl = values.evidenceUrl.trim();
    await run(async () => {
      await bugService.createResolutionEvent(activeWorkspaceId, bug.id, {
        candidateFingerprint: values.candidateFingerprint.trim(),
        resolutionNotes: values.resolutionNotes.trim(),
        evidenceLinks: evidenceUrl
          ? [{ url: evidenceUrl, label: values.evidenceLabel.trim() || undefined }]
          : [],
      });
      reload();
    }, 'Perbaikan dikirim ke QA untuk retest');
  };

  /**
   * Retest butuh siklus uji aktif untuk kandidat perbaikan Developer. Bila belum ada, dibuat
   * dari siklus QA sebelumnya (subtask, build, dan lingkungan yang sama) agar QA tidak buntu.
   */
  const ensureRetestCycle = async (workspaceId: string, targetBug: BugWithContext) => {
    // Membuat siklus menandai siklus aktif digantikan. API selalu menolak retest tanpa run uji asal,
    // jadi berhenti di sini sebelum hasil lulus QA ikut hilang dari siklus aktif.
    const originQaSubtaskId = targetBug.originatingTestResult?.testRun.qaSubtaskId;
    if (!originQaSubtaskId) throw new Error(RETEST_NEEDS_TEST_RESULT);
    const latestCycle = history?.cycles?.[history.cycles.length - 1];
    const candidate = latestCycle?.resolutionEvent.candidateFingerprint;
    if (!candidate) return;
    const cycles = await testManagementService.listQaTestCycles(
      workspaceId,
      targetBug.featureTaskId,
    );
    const mine = cycles.filter(
      (cycle) => cycle.ownerQaId === currentUserId && cycle.qaSubtaskId === originQaSubtaskId,
    );
    if (
      mine.some(
        (cycle) => cycle.candidateFingerprint === candidate && cycle.status === 'in_progress',
      )
    ) {
      return;
    }
    const origin = targetBug.originatingTestResult?.testRun;
    const base =
      mine.find(
        (cycle) => cycle.build === origin?.build && cycle.environment === origin?.environment,
      ) ?? mine[0];
    if (!base) {
      throw new Error(
        'Siklus uji untuk kandidat ini belum ada dan tidak ada siklus QA sebelumnya Anda di Feature ini. Buat siklus di halaman kerja QA lebih dulu.',
      );
    }
    await testManagementService.createQaTestCycle(workspaceId, {
      featureTaskId: targetBug.featureTaskId,
      qaSubtaskId: base.qaSubtaskId,
      candidateFingerprint: candidate,
      build: origin?.build ?? base.build,
      environment: origin?.environment ?? base.environment,
    });
    if (mine.some((cycle) => cycle.status === 'in_progress' || cycle.status === 'planned')) {
      dispatch(
        enqueueSnackbar(
          'Siklus uji baru dimulai untuk perbaikan ini; siklus sebelumnya ditandai digantikan.',
          'info',
        ),
      );
    }
  };

  const handleTriage = async (input: TriageBugInput) => {
    if (!activeWorkspaceId || !bug) return;
    await run(
      async () => {
        await bugService.triageBug(activeWorkspaceId, bug.id, input);
        reload();
      },
      input.outcome === 'accept' ? 'Bug diterima dan ditugaskan' : 'Bug ditolak di triase',
    ).catch(() => undefined);
  };

  const handleSaveFollowUp = async (input: UpdateBugProductionFollowUpInput) => {
    if (!activeWorkspaceId || !bug) return;
    await run(async () => {
      await bugService.updateProductionFollowUp(activeWorkspaceId, bug.id, input);
      reload();
    }, 'Tindak lanjut bug produksi disimpan').catch(() => undefined);
  };

  const handleReopen = async (reason: string) => {
    if (!activeWorkspaceId || !bug) return;
    await run(async () => {
      await bugService.reopenBug(activeWorkspaceId, bug.id, reason);
      reload();
    }, 'Bug dibuka kembali untuk Developer');
  };

  const handleStartRetest = () => {
    if (!activeWorkspaceId || !bug) return;
    void run(async () => {
      await ensureRetestCycle(activeWorkspaceId, bug);
      const retestRun = await bugService.createRetestRun(activeWorkspaceId, bug.id);
      navigate(getTestCaseRunPath(retestRun.testRun.testCaseId, retestRun.qaSubtaskId), {
        state: { returnTo: `${location.pathname}${location.search}` },
      });
    }).catch(() => undefined);
  };

  if (!isReady || isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4" aria-label="Memuat halaman kerja bug">
        <Skeleton className="h-5 w-48 rounded-lg" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (failure?.status === 403) {
    return (
      <AccessRestricted
        title="Akses bug dibatasi"
        description={accessDeniedDescription('Bug')}
        actionHref="/my-tasks"
      />
    );
  }
  if (failure?.status === 404) {
    return (
      <ErrorBoundaryFallback
        title="Bug tidak ditemukan (404)"
        illustration="lost"
        description="Bug ini tidak ada di Workspace aktif atau sudah dihapus."
        resetErrorBoundary={reload}
        showHomeButton
      />
    );
  }
  if (failure || !bug) {
    return (
      <ErrorBoundaryFallback
        error={failure ? new Error(failure.message) : undefined}
        title="Bug tidak tersedia"
        description="Bug tidak dapat dimuat. Coba lagi atau kembali ke Tugas Saya."
        resetErrorBoundary={reload}
        showHomeButton
      />
    );
  }

  const canFix =
    ['dev', 'developer'].includes(userRole) &&
    Boolean(bug.assigneeId && currentUserId && bug.assigneeId === currentUserId);
  // Only the QA assigned to the originating QA subtask may retest (same rule as the API).
  const originQaAssigneeId = bug.originatingTestResult?.testRun.qaAssigneeId;
  const hasRetestOrigin = Boolean(bug.originatingTestResult?.testRun.qaSubtaskId);
  const canRetest =
    userRole === 'qa' &&
    hasRetestOrigin &&
    (!originQaAssigneeId || originQaAssigneeId === currentUserId);
  const canReopen = ['qa', 'owner', 'admin'].includes(userRole);
  const canSetScope =
    ['qa', 'owner', 'admin'].includes(userRole) &&
    bug?.status !== 'needs_triage' &&
    bug?.status !== 'rejected';
  const lastReopen = [...activity]
    .reverse()
    .find((entry) => entry.action === 'bug_reopened' && entry.fromStatus === 'verified');
  const reopenReason =
    bug.status === 'reopened' && typeof lastReopen?.metadata?.reason === 'string'
      ? lastReopen.metadata.reason
      : null;

  const developers: BugTriageOption[] = members
    .filter((member) => member.role === 'dev')
    .map((member) => ({
      id: member.userId,
      label: member.user?.name || member.user?.email || member.userId,
    }));

  return (
    <div className="space-y-4">
      {canTriage && (
        <div className="mx-auto max-w-4xl">
          <BugTriagePanel
            source={bug.source}
            estimatedSeverity={bug.severity}
            developers={developers}
            requirements={triageRequirements}
            duplicateCandidates={duplicateCandidates}
            isBusy={isBusy}
            error={actionError}
            onSubmit={handleTriage}
          />
        </div>
      )}
      <BugWorkView
        bug={bug}
        history={history}
        reporterName={bug.createdBy ? memberName(bug.createdBy) : undefined}
        canFix={canFix}
        canRetest={canRetest}
        retestUnavailableReason={hasRetestOrigin ? null : RETEST_NEEDS_TEST_RESULT}
        canReopen={canReopen}
        reopenReason={reopenReason}
        isBusy={isBusy}
        error={actionError}
        onBack={() => navigate(returnTo, { state: returnState })}
        backLabel={getBackLabel(returnTo, 'Tugas Saya')}
        onOpenFeature={() =>
          navigate(`/work/features/${bug.featureTaskId}`, {
            state: { returnTo: `${location.pathname}${location.search}` },
          })
        }
        onStart={handleStart}
        onResolve={handleResolve}
        onStartRetest={handleStartRetest}
        onReopen={handleReopen}
        onSetScope={canSetScope ? handleSetScope : undefined}
      />
      {isProductionBug && (
        <div className="mx-auto max-w-4xl">
          <ProductionBugFollowUpPanel
            bug={bug}
            testCases={followUpTestCases}
            canEdit={canEditFollowUp}
            isBusy={isBusy}
            error={actionError}
            onSave={handleSaveFollowUp}
          />
        </div>
      )}
    </div>
  );
};
