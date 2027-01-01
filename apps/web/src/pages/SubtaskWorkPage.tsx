import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type {
  TaskActivity,
  TaskTestCaseExecution,
  ParentTaskDeliveryTrace,
  SubtaskAcceptanceCheck,
  TaskComment,
  TaskStatus,
} from '@qlick/contracts';
import { Skeleton } from '../components/ui/atoms/Skeleton';
import { AccessRestricted } from '../components/ui/organisms/AccessRestricted';
import { ErrorBoundaryFallback } from '../components/ui/organisms/ErrorBoundary';
import { QaSubtaskWorkSection } from './QaSubtaskWorkSection';
import { SubtaskReviewCard } from '../components/ui/organisms/myTasks/SubtaskReviewCard';
import { SubtaskWorkView } from '../components/ui/organisms/myTasks/SubtaskWorkView';
import { useTaskWithParent } from '../lib/hooks/useTaskWithParent';
import { taskService } from '../lib/api/taskService';
import { traceabilityService } from '../lib/api/traceabilityService';
import { testManagementService } from '../lib/api/testManagementService';
import { selectCurrentUserId } from '../store/authSlice';
import { fetchMembers, selectActiveWorkspaceRole } from '../store/workspaceSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';
import { updateTask } from '../store/taskSlice';
import { useAssigneeName } from '../lib/hooks/useAssigneeName';
import { TaskBlockersSection } from '../components/ui/organisms/taskDetail/TaskBlockersSection';
import { TaskRelationsSection } from '../components/ui/organisms/taskDetail/TaskRelationsSection';
import { TaskAttachmentsPanel } from '../components/ui/organisms/taskDetail/TaskAttachmentsPanel';
import { ReportBugSection } from '../components/ui/organisms/bugs/ReportBugSection';
import { addCommentToThread, replaceCommentInThread } from '../lib/utils/commentTree';
import { accessDeniedDescription } from '../lib/utils/accessCopy';
import { getBackLabel } from '../lib/utils/sectionLabel';

/**
 * Halaman kerja subtask (ADR-035): menggantikan drawer subtask lewat tautan langsung.
 * Developer mengecek kriteria, berdiskusi, dan mengirim ke QA; peran lain hanya melihat.
 */
export const SubtaskWorkPage: React.FC = () => {
  const { subtaskId } = useParams<{ subtaskId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector(selectCurrentUserId);
  const userRole = useAppSelector(selectActiveWorkspaceRole) || '';
  const { activeWorkspaceId, isInitialized, members } = useAppSelector((state) => state.workspace);
  const isReady = isInitialized && Boolean(activeWorkspaceId);

  const { task, parentTask, isTaskLoading, failure, reload } = useTaskWithParent(
    activeWorkspaceId || undefined,
    subtaskId,
    isReady,
  );
  const ACTIVITY_PAGE_SIZE = 50;
  const [trace, setTrace] = useState<ParentTaskDeliveryTrace | null>(null);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [acceptanceChecks, setAcceptanceChecks] = useState<SubtaskAcceptanceCheck[]>([]);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [activities, setActivities] = useState<TaskActivity[]>([]);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityPage, setActivityPage] = useState(1);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);

  useEffect(() => {
    if (activeWorkspaceId) void dispatch(fetchMembers(activeWorkspaceId));
  }, [activeWorkspaceId, dispatch]);

  const parentId = task?.parentTaskId ?? null;
  useEffect(() => {
    let isCurrent = true;
    setTrace(null);
    if (!activeWorkspaceId || !parentId) return undefined;
    traceabilityService
      .getParentTaskDeliveryTrace(activeWorkspaceId, parentId)
      .then((result) => {
        if (isCurrent) setTrace(result);
      })
      .catch(() => {
        if (isCurrent) setTrace(null);
      });
    return () => {
      isCurrent = false;
    };
  }, [activeWorkspaceId, parentId]);

  useEffect(() => {
    let isCurrent = true;
    setComments([]);
    if (!activeWorkspaceId || !task) return undefined;
    taskService
      .listTaskComments(activeWorkspaceId, task.id)
      .then((result) => {
        if (isCurrent) setComments(result.comments || []);
      })
      .catch(() => {
        if (isCurrent) setComments([]);
      });
    return () => {
      isCurrent = false;
    };
  }, [activeWorkspaceId, task]);

  const isQaSubtask = task?.deliveryArea === 'qa';
  useEffect(() => {
    let isCurrent = true;
    setAcceptanceChecks([]);
    if (!activeWorkspaceId || !task || isQaSubtask) return undefined;
    taskService
      .listAcceptanceChecks(activeWorkspaceId, task.id)
      .then((result) => {
        if (isCurrent) setAcceptanceChecks(result.checks);
      })
      .catch(() => {
        if (isCurrent) setAcceptanceChecks([]);
      });
    return () => {
      isCurrent = false;
    };
    // Hanya dimuat ulang saat subtask berganti, bukan saat status berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId, task?.id, isQaSubtask]);

  const taskId = task?.id ?? null;
  const loadActivity = useCallback(
    async (page = 1, append = false) => {
      if (
        !activeWorkspaceId ||
        !taskId ||
        isQaSubtask ||
        typeof taskService.listTaskActivity !== 'function'
      ) {
        return;
      }
      setIsLoadingActivity(true);
      setActivityError(null);
      try {
        const res = await taskService.listTaskActivity(
          activeWorkspaceId,
          taskId,
          page,
          ACTIVITY_PAGE_SIZE,
        );
        setActivities((prev) =>
          append ? [...prev, ...(res.activities ?? [])] : (res.activities ?? []),
        );
        setActivityTotal(res.total ?? 0);
        setActivityPage(res.page ?? page);
      } catch (error) {
        setActivityError(
          error instanceof Error ? error.message : 'Riwayat aktivitas tidak dapat dimuat.',
        );
      } finally {
        setIsLoadingActivity(false);
      }
    },
    [activeWorkspaceId, taskId, isQaSubtask],
  );

  useEffect(() => {
    setActivities([]);
    setActivityTotal(0);
    setActivityPage(1);
    setActivityError(null);
    if (!activeWorkspaceId || !taskId || isQaSubtask) return;
    void loadActivity(1);
  }, [activeWorkspaceId, taskId, isQaSubtask, loadActivity]);

  // E2E-SDLC-FLOW P7 (AC-13): Test Case QA sebagai patokan Developer, hanya baca.
  const [testExecutions, setTestExecutions] = useState<TaskTestCaseExecution[] | null>(null);
  const [testExecutionsError, setTestExecutionsError] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    setTestExecutions(null);
    setTestExecutionsError(null);
    if (!activeWorkspaceId || !task || isQaSubtask) return undefined;
    testManagementService
      .getTaskTestExecutions(activeWorkspaceId, task.id)
      .then((result) => {
        if (isCurrent) setTestExecutions(result.executions);
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setTestExecutions([]);
          setTestExecutionsError(
            error instanceof Error ? error.message : 'Test Case QA tidak dapat dimuat.',
          );
        }
      });
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId, task?.id, isQaSubtask]);

  const returnTo = useMemo(() => {
    const candidate = (location.state as { returnTo?: unknown } | null)?.returnTo;
    return typeof candidate === 'string' && candidate.startsWith('/') ? candidate : '/my-tasks';
  }, [location.state]);
  const returnState = (location.state as { returnState?: unknown } | null)?.returnState;

  const memberName = useAssigneeName();

  const isPlanner = ['owner', 'admin', 'po'].includes(userRole.toLowerCase());
  const isAssignedDev =
    ['dev', 'developer'].includes(userRole.toLowerCase()) &&
    Boolean(task?.assigneeId && currentUserId && task.assigneeId === currentUserId);

  // DEV-FLOW-HANDOFF-UI (F5): QA yang ditugaskan di Feature ini, dari trace yang sudah dimuat.
  const qaReviewerNames = useMemo(() => {
    const names = (trace?.featureSubtasks ?? [])
      .filter((item) => item.deliveryArea === 'qa' && item.status !== 'canceled' && item.assigneeId)
      .map((item) => memberName(item.assigneeId!) ?? 'QA')
      .filter(Boolean);
    return [...new Set(names)];
  }, [trace, memberName]);
  const isActorAssignee = Boolean(
    task?.assigneeId && currentUserId && task.assigneeId === currentUserId,
  );

  // UXP-5 (F14): cek mandiri terkunci setelah subtask dikirim ke QA atau selesai, agar checkbox
  // tidak tampak bisa diubah selama review.
  const criteriaLocked = ['in_review', 'done', 'canceled'].includes(task?.status ?? '');
  const canCheckCriteria =
    !criteriaLocked && (isAssignedDev || ['owner', 'admin'].includes(userRole.toLowerCase()));

  const toggleCriterion = async (criterionId: string, checked: boolean) => {
    if (!activeWorkspaceId || !task) return;
    const previous = acceptanceChecks;
    // Pembaruan optimistis; server mengembalikan daftar yang berlaku.
    setAcceptanceChecks(
      checked
        ? [
            ...previous,
            {
              acceptanceCriterionId: criterionId,
              checkedBy: currentUserId ?? '',
              checkedByName: (currentUserId && memberName(currentUserId)) || 'Anda',
              checkedAt: new Date().toISOString(),
            },
          ]
        : previous.filter((check) => check.acceptanceCriterionId !== criterionId),
    );
    try {
      const result = await taskService.setAcceptanceCheck(
        activeWorkspaceId,
        task.id,
        criterionId,
        checked,
      );
      setAcceptanceChecks(result.checks);
    } catch (error) {
      setAcceptanceChecks(previous);
      dispatch(
        enqueueSnackbar(error instanceof Error ? error.message : 'Centang gagal disimpan', 'error'),
      );
    }
  };

  const changeStatus = async (
    status: TaskStatus,
    successMessage: string,
    options: { handoffMessage?: string; reviewNotes?: string } = {},
  ) => {
    if (!activeWorkspaceId || !task) return;
    const { handoffMessage, reviewNotes } = options;
    setIsUpdatingStatus(true);
    try {
      await dispatch(
        updateTask({
          workspaceId: activeWorkspaceId,
          taskId: task.id,
          input: reviewNotes ? { status, reviewNotes } : { status },
        }),
      ).unwrap();
      dispatch(enqueueSnackbar(successMessage, 'success'));
      if (status === 'in_review' && handoffMessage) {
        // Pesan serah-terima ke QA; kegagalan di sini tidak membatalkan pengiriman yang sudah berhasil.
        try {
          await taskService.createTaskComment(activeWorkspaceId, task.id, {
            body: handoffMessage,
            handoffKind: 'ready_for_qa',
            mentionedUserIds: [],
          });
        } catch {
          dispatch(
            enqueueSnackbar('Subtask terkirim, tetapi pesan untuk QA gagal disimpan.', 'error'),
          );
        }
      }
      reload();
    } catch (error) {
      dispatch(
        enqueueSnackbar(
          error instanceof Error ? error.message : 'Status gagal diperbarui',
          'error',
        ),
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const reportCommentError = (error: unknown, fallback: string) => {
    dispatch(enqueueSnackbar(error instanceof Error ? error.message : fallback, 'error'));
  };

  const postComment = async (
    body: string,
    parentCommentId?: string | null,
    mentionedUserIds: string[] = [],
  ) => {
    if (!activeWorkspaceId || !task) return;
    try {
      const created = await taskService.createTaskComment(activeWorkspaceId, task.id, {
        body,
        mentionedUserIds,
        parentCommentId: parentCommentId || undefined,
      });
      setComments((prev) => addCommentToThread(prev, created, parentCommentId));
    } catch (error) {
      reportCommentError(error, 'Gagal mengirim pesan');
      throw error;
    }
  };

  // AUTH-008: the API lets only the author edit or soft-delete a message.
  const updateComment = async (commentId: string, body: string) => {
    if (!activeWorkspaceId || !task) return;
    try {
      const updated = await taskService.updateTaskComment(activeWorkspaceId, task.id, commentId, {
        body,
      });
      setComments((prev) => replaceCommentInThread(prev, updated));
    } catch (error) {
      reportCommentError(error, 'Pesan gagal diubah');
      throw error;
    }
  };

  const deleteComment = async (commentId: string) => {
    if (!activeWorkspaceId || !task) return;
    try {
      const deleted = await taskService.deleteTaskComment(activeWorkspaceId, task.id, commentId);
      setComments((prev) => replaceCommentInThread(prev, deleted));
    } catch (error) {
      reportCommentError(error, 'Pesan gagal dihapus');
      throw error;
    }
  };

  if (!isReady || isTaskLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4" aria-label="Memuat halaman kerja subtask">
        <Skeleton className="h-5 w-48 rounded-lg" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (failure?.status === 403) {
    return (
      <AccessRestricted
        title="Akses subtask dibatasi"
        description={accessDeniedDescription('Subtask')}
        actionHref="/my-tasks"
      />
    );
  }
  if (failure?.status === 404) {
    return (
      <ErrorBoundaryFallback
        title="Subtask tidak ditemukan (404)"
        illustration="lost"
        description="Subtask ini tidak ada di Workspace aktif atau sudah dihapus."
        resetErrorBoundary={reload}
        showHomeButton
      />
    );
  }
  if (failure || !task) {
    return (
      <ErrorBoundaryFallback
        error={failure ? new Error(failure.message) : undefined}
        title="Subtask tidak tersedia"
        description="Subtask tidak dapat dimuat. Coba lagi atau kembali ke Tugas Saya."
        resetErrorBoundary={reload}
        showHomeButton
      />
    );
  }

  const relationsContent = activeWorkspaceId ? (
    <div className="space-y-4">
      <TaskBlockersSection workspaceId={activeWorkspaceId} taskId={task.id} />
      <TaskRelationsSection workspaceId={activeWorkspaceId} taskId={task.id} />
    </div>
  ) : null;

  const attachmentsContent = activeWorkspaceId ? (
    <TaskAttachmentsPanel
      workspaceId={activeWorkspaceId}
      taskId={task.id}
      currentUserId={currentUserId || null}
      canPlan={isPlanner || isAssignedDev}
      onAttachmentChanged={() => void loadActivity(activityPage)}
    />
  ) : null;

  const blockers = activeWorkspaceId ? (
    <div className="mx-auto mt-4 max-w-4xl">
      <TaskBlockersSection workspaceId={activeWorkspaceId} taskId={task.id} />
      <div className="mt-4">
        <TaskRelationsSection workspaceId={activeWorkspaceId} taskId={task.id} />
      </div>
      {userRole === 'dev' && parentTask && (
        <div className="mt-4">
          <ReportBugSection
            workspaceId={activeWorkspaceId}
            featureTaskId={parentTask.id}
            featureTitle={parentTask.title}
          />
        </div>
      )}
    </div>
  ) : null;

  if (task.deliveryArea === 'qa') {
    return (
      <>
        <QaSubtaskWorkSection
          subtask={task}
          parentTask={parentTask}
          trace={trace}
          memberName={memberName}
        />
        {blockers}
      </>
    );
  }

  return (
    <>
      <SubtaskWorkView
        subtask={task}
        parentTask={parentTask}
        trace={trace}
        comments={comments}
        assigneeName={task.assigneeId ? memberName(task.assigneeId) : undefined}
        resolveMemberName={memberName}
        canChangeStatus={isPlanner || isAssignedDev}
        isActorAssignee={isActorAssignee}
        qaReviewerNames={qaReviewerNames}
        acceptanceChecks={acceptanceChecks}
        canCheckCriteria={canCheckCriteria}
        criteriaLockedReason={
          criteriaLocked
            ? task?.status === 'in_review'
              ? 'Terkunci selama review QA.'
              : 'Terkunci karena subtask sudah ditutup.'
            : undefined
        }
        onToggleCriterion={(criterionId, checked) => void toggleCriterion(criterionId, checked)}
        isUpdatingStatus={isUpdatingStatus}
        onBack={() => navigate(returnTo, { state: returnState })}
        backLabel={getBackLabel(returnTo, 'Tugas Saya')}
        onOpenFeature={() => {
          if (parentTask)
            navigate(`/work/features/${parentTask.id}`, {
              state: {
                returnTo: `${location.pathname}${location.search}`,
                returnState: location.state,
              },
            });
        }}
        onStart={() =>
          void changeStatus(
            'in_progress',
            task.status === 'changes_requested' ? 'Perbaikan dimulai' : 'Subtask mulai dikerjakan',
          )
        }
        onSendToQa={(message) =>
          void changeStatus('in_review', 'Subtask dikirim ke QA untuk diverifikasi', {
            handoffMessage: message,
          })
        }
        onPostComment={postComment}
        onUpdateComment={updateComment}
        onDeleteComment={deleteComment}
        currentUserId={currentUserId || undefined}
        members={members}
        testExecutions={testExecutions}
        testExecutionsError={testExecutionsError}
        activities={activities}
        activityTotal={activityTotal}
        activityPage={activityPage}
        activityPageSize={ACTIVITY_PAGE_SIZE}
        isLoadingActivity={isLoadingActivity}
        activityError={activityError}
        onLoadActivity={(page = 1, append = false) => void loadActivity(page, append)}
        attachmentsSlot={attachmentsContent}
        relationsSlot={relationsContent}
        reviewSlot={
          isPlanner ? (
            <SubtaskReviewCard
              key={task.status}
              status={task.status}
              // The server lets only the Owner approve their own work (assertCanMutateTask).
              canApprove={!isActorAssignee || userRole.toLowerCase() === 'owner'}
              isSaving={isUpdatingStatus}
              onApprove={() => void changeStatus('done', 'Subtask disetujui')}
              onRequestChanges={(reviewNotes) =>
                void changeStatus('changes_requested', 'Subtask dikembalikan ke Developer', {
                  reviewNotes,
                })
              }
              onReopen={(reviewNotes) =>
                void changeStatus(
                  task.status === 'canceled' ? 'todo' : 'in_progress',
                  'Subtask dibuka kembali',
                  { reviewNotes },
                )
              }
            />
          ) : undefined
        }
      />
      {activeWorkspaceId && userRole === 'dev' && parentTask && (
        <div className="mx-auto mt-4 max-w-[1360px]">
          <ReportBugSection
            workspaceId={activeWorkspaceId}
            featureTaskId={parentTask.id}
            featureTitle={parentTask.title}
          />
        </div>
      )}
    </>
  );
};
