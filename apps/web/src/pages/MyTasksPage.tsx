import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WorkQueueItem } from '@qlick/contracts';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { RootState } from '../store/store';
import { selectCurrentUserId } from '../store/authSlice';
import { fetchTasks, fetchTaskById } from '../store/taskSlice';
import { fetchMembers } from '../store/workspaceSlice';
import { taskService } from '../lib/api/taskService';
import { enqueueSnackbar } from '../store/uiSlice';
import { MyTasksDashboard } from '../features/myTasks';
import { FeatureSpecCreateModal } from '../features/tasks';
import { EmptyWorkspaceOnboarding } from '../features/workspaces';
import { LoadingSpinner } from '../components/ui/atoms/LoadingSpinner';
import { useRoleAwareWorkQueue } from '../lib/hooks/useRoleAwareWorkQueue';
import { getBugWorkPath, getTaskPagePath } from '../lib/utils/taskRoutes';
import {
  getQueueItemTarget,
  getWorkQueueRouteContext,
  stripWorkQueueLegacyParams,
} from '../lib/utils/workQueueRoute';
import {
  parseWorkQueueFilters,
  patchWorkQueueFilters,
  type WorkQueueFilters,
} from '../lib/utils/workQueueFilters';
import { usePatchSearchParams } from '../lib/hooks/usePatchSearchParams';

export const MyTasksPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    activeWorkspaceId,
    workspaces,
    members,
    isLoading: isWsLoading,
    isInitialized: isWsInitialized,
  } = useAppSelector((state: RootState) => state.workspace);
  const currentUserId = useAppSelector(selectCurrentUserId);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0],
    [workspaces, activeWorkspaceId],
  );
  const userRole = activeWorkspace?.role || activeWorkspace?.myRole || '';
  // UXP-7 (F13): Developer tanpa spesialisasi tidak dicocokkan ke subtask terbuka; jelaskan ini
  // di Tugas Saya yang kosong. Hanya dinilai setelah daftar anggota memuat pengguna ini.
  const ownMembership = members.find((member) => member.userId === currentUserId);
  const developerWithoutSpecialty =
    ['dev', 'developer'].includes(String(userRole).toLowerCase()) &&
    Boolean(ownMembership) &&
    (ownMembership?.specialties ?? []).length === 0;

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const queueTriggerRef = useRef<HTMLElement | null>(null);
  const queueRouteContext = useMemo(
    () => getWorkQueueRouteContext(location.search),
    [location.search],
  );
  // MY-TASKS-FLOW-ALIGN: filter antrean tinggal di URL; halaman tujuan kembali ke URL yang sama.
  const [searchParams, patchSearchParams] = usePatchSearchParams();
  const queueFilters = useMemo(() => parseWorkQueueFilters(searchParams), [searchParams]);
  const handleQueueFiltersChange = useCallback(
    (patch: Partial<WorkQueueFilters>) =>
      patchSearchParams((current) => patchWorkQueueFilters(current, patch), true),
    [patchSearchParams],
  );
  const returnTo = useMemo(() => stripWorkQueueLegacyParams(location.search), [location.search]);

  const reloadTasks = useCallback(() => {
    if (activeWorkspaceId) {
      dispatch(
        fetchTasks({
          workspaceId: activeWorkspaceId,
          query: {
            myTasksOnly: true,
            includeSubtaskSummary: true,
          },
        }),
      );
    }
  }, [activeWorkspaceId, dispatch]);

  useEffect(() => {
    reloadTasks();
  }, [currentUserId, reloadTasks]);

  useEffect(() => {
    if (activeWorkspaceId) {
      dispatch(fetchMembers(activeWorkspaceId));
    }
  }, [activeWorkspaceId, dispatch]);

  const { state: workQueueState, reload: reloadWorkQueue } = useRoleAwareWorkQueue(
    activeWorkspaceId || undefined,
  );

  const handleOpenTaskById = useCallback(
    async (taskId: string) => {
      if (!activeWorkspaceId) return;
      queueTriggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      try {
        const task = await dispatch(
          fetchTaskById({
            workspaceId: activeWorkspaceId,
            taskId,
          }),
        ).unwrap();
        // Pengalih (AC-2.3): ?taskId= membuka halaman Feature atau halaman kerja subtask.
        navigate(getTaskPagePath(task), {
          replace: true,
          state: { returnTo },
        });
      } catch (error) {
        // unwrap() melempar objek error serial (bukan Error); tampilkan alasan aslinya.
        const detail =
          error && typeof error === 'object' && 'message' in error
            ? String((error as { message?: unknown }).message || '')
            : '';
        dispatch(
          enqueueSnackbar(
            detail
              ? `Pekerjaan ini tidak dapat dibuka: ${detail}`
              : 'Pekerjaan ini tidak dapat dibuka.',
            'error',
          ),
        );
      }
    },
    [activeWorkspaceId, dispatch, navigate, returnTo],
  );

  useEffect(() => {
    // Tautan lama ?bugId= diarahkan ke halaman kerja Bug yang baru.
    if (!queueRouteContext.bugId) return;
    navigate(getBugWorkPath(queueRouteContext.bugId), {
      replace: true,
      state: { returnTo },
    });
  }, [navigate, queueRouteContext.bugId, returnTo]);

  useEffect(() => {
    if (!queueRouteContext.taskId) return;
    void handleOpenTaskById(queueRouteContext.taskId);
  }, [handleOpenTaskById, queueRouteContext.taskId]);

  const handleOpenQueueItem = useCallback(
    async (item: WorkQueueItem) => {
      // AC-3.8: Persetujuan QA dikerjakan di halaman kerja QA subtask milik pengguna (P4c).
      // Tertahan: subtask yang belum selesai. Siap: subtask QA yang sudah selesai.
      if (item.bucketCode === 'qa_sign_off' && activeWorkspaceId && currentUserId) {
        try {
          const result = await taskService.listSubtasks(
            activeWorkspaceId,
            item.featureTaskId ?? item.subjectId,
            1,
            100,
          );
          const mine = result.tasks.filter(
            (task) => task.deliveryArea === 'qa' && task.assigneeId === currentUserId,
          );
          // Kartu tertahan dibuat server setelah subtask QA selesai, jadi subtask yang sudah
          // selesai juga sah sebagai tujuan; yang belum selesai didahulukan.
          const active = mine.filter((task) => task.status !== 'canceled');
          const open = active.filter((task) => task.status !== 'done');
          const done = active
            .filter((task) => task.status === 'done')
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          const target = item.workState === 'blocked' ? (open[0] ?? done[0]) : (done[0] ?? open[0]);
          if (target) {
            navigate(`/work/subtasks/${target.id}`, { state: { returnTo } });
          } else {
            dispatch(
              enqueueSnackbar(
                'Tidak ada subtask QA milik Anda di Feature ini. Buka Feature untuk melihat siapa yang menahan.',
                'info',
              ),
            );
          }
        } catch (error) {
          dispatch(
            enqueueSnackbar(
              error instanceof Error ? error.message : 'Subtask QA tidak dapat dimuat.',
              'error',
            ),
          );
        }
        return;
      }
      // MY-TASKS-FLOW-ALIGN: satu tujuan untuk semua kartu, langsung ke halaman akhir (Bug,
      // subtask, atau tahap Feature yang tepat), tanpa mampir ke /my-tasks?taskId=.
      const target = getQueueItemTarget(item);
      if (target) navigate(target, { state: { returnTo } });
    },
    [activeWorkspaceId, currentUserId, dispatch, navigate, returnTo],
  );

  // Balas langsung (AC-4.4): komentar di task yang sama, membalas komentar pengirim bila ada,
  // dan menyebut pengirim agar ia mendapat notifikasi diskusi yang sudah ada.
  const handleReplyQueueItem = useCallback(
    async (item: WorkQueueItem, body: string) => {
      if (!activeWorkspaceId) return;
      await taskService.createTaskComment(activeWorkspaceId, item.subjectId, {
        body,
        parentCommentId: item.lastMessage?.threadRootId ?? null,
        handoffKind: String(userRole).toLowerCase() === 'qa' ? 'question' : 'answer',
        mentionedUserIds: item.sender && item.sender.id !== currentUserId ? [item.sender.id] : [],
      });
      dispatch(enqueueSnackbar('Balasan terkirim', 'success'));
      reloadWorkQueue();
    },
    [activeWorkspaceId, currentUserId, dispatch, reloadWorkQueue, userRole],
  );

  // Ambil (AC-5.10, ADR-038): klaim atomik dengan versi kartu. 409 berarti sudah diambil anggota
  // lain atau kartu usang; antrean selalu dimuat ulang agar kartu tidak menyesatkan.
  const handleClaimQueueItem = useCallback(
    async (item: WorkQueueItem) => {
      if (!activeWorkspaceId) return;
      try {
        await taskService.claimTask(activeWorkspaceId, item.subjectId, {
          expectedUpdatedAt: item.sourceUpdatedAt,
        });
        dispatch(enqueueSnackbar(`Subtask "${item.title}" sekarang milik Anda.`, 'success'));
      } catch (error) {
        const status = (error as { status?: number }).status;
        dispatch(
          enqueueSnackbar(
            status === 409
              ? 'Subtask ini sudah diambil anggota lain atau baru berubah. Antrean dimuat ulang.'
              : error instanceof Error
                ? error.message
                : 'Subtask tidak dapat diambil.',
            status === 409 ? 'info' : 'error',
          ),
        );
      } finally {
        reloadWorkQueue();
      }
    },
    [activeWorkspaceId, dispatch, reloadWorkQueue],
  );

  if (!isWsInitialized || (isWsLoading && workspaces.length === 0)) {
    return (
      <div className="py-24 flex items-center justify-center" aria-label="Memuat workspace">
        <LoadingSpinner size="lg" variant="brand" />
      </div>
    );
  }

  if (workspaces.length === 0) {
    return <EmptyWorkspaceOnboarding />;
  }

  return (
    <>
      <MyTasksDashboard
        queueFilters={queueFilters}
        onQueueFiltersChange={handleQueueFiltersChange}
        userRole={userRole}
        queueState={workQueueState}
        onRefreshQueue={reloadWorkQueue}
        onOpenQueueItem={handleOpenQueueItem}
        currentUserId={currentUserId}
        onReplyQueueItem={handleReplyQueueItem}
        onClaimQueueItem={handleClaimQueueItem}
        developerWithoutSpecialty={developerWithoutSpecialty}
        onCreateFeatureClick={() => setIsCreateModalOpen(true)}
      />

      {/* Buat Feature: tahap Plan lebih dulu (SINGLE-FEATURE-ENTRY) */}
      <FeatureSpecCreateModal
        isOpen={isCreateModalOpen}
        workspaceId={activeWorkspaceId}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(spec) => {
          setIsCreateModalOpen(false);
          reloadTasks();
          reloadWorkQueue();
          navigate(`/work/features/${spec.featureTaskId}?tahap=plan`, {
            state: { returnTo: `${location.pathname}${location.search}` },
          });
        }}
      />
    </>
  );
};
