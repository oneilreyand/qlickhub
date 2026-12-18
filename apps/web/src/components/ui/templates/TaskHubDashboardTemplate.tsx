import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { FolderTreeNode, Task } from '@qlick/contracts';
import { Card } from '../atoms/Card';
import { Drawer } from '../molecules/Drawer';
import { FolderTree } from '../organisms/FolderTree';
import {
  TaskCollection,
  type TaskCollectionGroupBy,
  type TaskDeliveryTraceRowState,
} from '../organisms/TaskCollection';
import { TaskDetailDrawer } from '../organisms/TaskDetailDrawer';
import { FeatureSpecCreateModal } from '../organisms/FeatureSpecCreateModal';
import { TaskHubKanbanBoard } from '../organisms/taskHub/TaskHubKanbanBoard';
import { TaskHubSchedule } from '../organisms/taskHub/TaskHubSchedule';
import { TaskHubHeader } from '../organisms/taskHub/TaskHubHeader';
import { TaskHubControlsBar } from '../organisms/taskHub/TaskHubControlsBar';
import { TaskHubErrorBanner } from '../organisms/taskHub/TaskHubErrorBanner';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { enqueueSnackbar } from '../../../store/uiSlice';
import { RootState } from '../../../store/store';
import { selectCurrentUserId } from '../../../store/authSlice';
import {
  fetchFolderTree,
  createFolder as createFolderThunk,
  updateFolder as updateFolderThunk,
  archiveFolder as archiveFolderThunk,
  setSelectedFolderId,
} from '../../../store/folderSlice';
import { fetchTasks, fetchTaskById, setSelectedTaskId } from '../../../store/taskSlice';
import { fetchMembers } from '../../../store/workspaceSlice';
import { useDebounce } from '../../../lib/hooks/useDebounce';
import { usePatchSearchParams } from '../../../lib/hooks/usePatchSearchParams';
import { useReleaseReadinessMap } from '../../../lib/hooks/useReleaseReadinessMap';
import { traceabilityService } from '../../../lib/api/traceabilityService';
import {
  parseTaskHubQueryState,
  patchTaskHubQueryState,
  type TaskHubInvolvementFilter,
  type TaskHubViewMode,
} from '../../../lib/utils/taskHubQueryState';

const statusFilters: { label: string; value: string }[] = [
  { label: 'SEMUA', value: 'ALL' },
  { label: 'Belum Dikerjakan', value: 'todo' },
  { label: 'Sedang Dikerjakan', value: 'in_progress' },
  { label: 'Dalam Review', value: 'in_review' },
  { label: 'Selesai', value: 'done' },
  { label: 'Dibatalkan', value: 'canceled' },
];

const priorityFilters: { label: string; value: string }[] = [
  { label: 'Semua prioritas', value: 'ALL' },
  { label: 'Mendesak', value: 'urgent' },
  { label: 'Tinggi', value: 'high' },
  { label: 'Sedang', value: 'medium' },
  { label: 'Rendah', value: 'low' },
];

/**
 * Recursively finds a folder node by ID within arbitrary nesting levels.
 */
function findFolderInTree(folders: FolderTreeNode[], folderId: string): FolderTreeNode | null {
  for (const folder of folders) {
    if (folder.id === folderId) return folder;
    if (folder.children && folder.children.length > 0) {
      const found = findFolderInTree(folder.children, folderId);
      if (found) return found;
    }
  }
  return null;
}

export const TaskHubDashboardTemplate: React.FC = () => {
  const dispatch = useAppDispatch();
  const [searchParams, patchSearchParams] = usePatchSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Granular selectors to minimize unwanted re-renders
  const activeWorkspaceId = useAppSelector(
    (state: RootState) => state.workspace?.activeWorkspaceId,
  );
  const workspaces = useAppSelector((state: RootState) => state.workspace?.workspaces || []);
  const workspaceMembers = useAppSelector((state: RootState) => state.workspace?.members || []);
  const folders = useAppSelector((state: RootState) => state.folder?.folders || []);
  const isFolderLoading = useAppSelector((state: RootState) => state.folder?.isLoading || false);
  const folderError = useAppSelector((state: RootState) => state.folder?.error || null);
  const selectedFolderId = useAppSelector(
    (state: RootState) => state.folder?.selectedFolderId || null,
  );
  const tasks = useAppSelector((state: RootState) => state.task?.tasks || []);
  const isTaskLoading = useAppSelector((state: RootState) => state.task?.isLoading || false);
  const taskError = useAppSelector((state: RootState) => state.task?.error || null);
  const selectedTaskId = useAppSelector((state: RootState) => state.task?.selectedTaskId || null);
  const detailLoadingTaskId = useAppSelector(
    (state: RootState) => state.task?.detailLoadingTaskId || null,
  );
  const detailError = useAppSelector((state: RootState) => state.task?.detailError || null);
  const currentUserId = useAppSelector(selectCurrentUserId);

  const taskHubQueryState = useMemo(() => parseTaskHubQueryState(searchParams), [searchParams]);
  const searchQuery = taskHubQueryState.searchQuery;
  const debouncedSearchQuery = useDebounce(searchQuery, 250);
  const statusFilter = taskHubQueryState.statusFilter;
  const priorityFilter = taskHubQueryState.priorityFilter;
  const involvementFilter = taskHubQueryState.involvementFilter;
  const datePresetView = taskHubQueryState.datePreset;
  const dateRange = taskHubQueryState.dateRange;
  const viewMode = taskHubQueryState.viewMode;
  const kanbanFeatureId = taskHubQueryState.kanbanFeatureId;
  const unfiledOnly = taskHubQueryState.unfiledOnly;
  const [isIdeaModalOpen, setIsIdeaModalOpen] = useState(false);
  const [quickCreateTitle, setQuickCreateTitle] = useState('');
  const [listGroupBy, setListGroupBy] = useState<TaskCollectionGroupBy>('status');
  const [collapsedListGroups, setCollapsedListGroups] = useState<Set<string>>(new Set());
  const [isMobileFolderDrawerOpen, setIsMobileFolderDrawerOpen] = useState(false);
  const [deliveryTraceStateByTaskId, setDeliveryTraceStateByTaskId] = useState<
    Record<string, TaskDeliveryTraceRowState>
  >({});

  const activeWorkspace = useMemo(
    () => workspaces.find((w: { id: string }) => w.id === activeWorkspaceId),
    [workspaces, activeWorkspaceId],
  );

  // The shared list can still hold an earlier route's all-task result for one render.
  // Task Hub only presents root Features from the active Workspace.
  const hubTasks = useMemo(
    () => tasks.filter((task) => task.workspaceId === activeWorkspaceId && !task.parentTaskId),
    [activeWorkspaceId, tasks],
  );

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId],
  );
  const workspaceFeatureTaskIds = useMemo(() => hubTasks.map((task) => task.id), [hubTasks]);
  const { stateByFeatureTaskId: releaseReadinessStateByTaskId, reload: reloadReleaseReadiness } =
    useReleaseReadinessMap(activeWorkspaceId || undefined, workspaceFeatureTaskIds);

  // Recursive check: finds the folder anywhere in the tree and checks if it has child folders
  const selectedFolderNode = useMemo(
    () => (selectedFolderId ? findFolderInTree(folders, selectedFolderId) : null),
    [folders, selectedFolderId],
  );

  const selectedFolderIsParent = useMemo(
    () =>
      Boolean(
        selectedFolderNode && selectedFolderNode.children && selectedFolderNode.children.length > 0,
      ),
    [selectedFolderNode],
  );

  useEffect(() => {
    dispatch(setSelectedFolderId(taskHubQueryState.folderId));
    dispatch(setSelectedTaskId(taskHubQueryState.taskId));
  }, [taskHubQueryState.folderId, taskHubQueryState.taskId, dispatch]);

  const updateTaskHubQuery = useCallback(
    (patch: Parameters<typeof patchTaskHubQueryState>[1], replace = false) => {
      patchSearchParams((current) => patchTaskHubQueryState(current, patch), replace);
    },
    [patchSearchParams],
  );

  useEffect(() => {
    if (activeWorkspaceId && selectedTaskId && !tasks.some((t) => t.id === selectedTaskId)) {
      void dispatch(fetchTaskById({ workspaceId: activeWorkspaceId, taskId: selectedTaskId }));
    }
  }, [activeWorkspaceId, selectedTaskId, tasks, dispatch]);

  useEffect(() => {
    return () => {
      dispatch(setSelectedTaskId(null));
    };
  }, [dispatch]);

  useEffect(() => {
    if (activeWorkspaceId) {
      dispatch(fetchFolderTree(activeWorkspaceId));
      dispatch(fetchMembers(activeWorkspaceId));
    }
  }, [activeWorkspaceId, dispatch]);

  // Fetch tasks with datePreset query param from backend API
  useEffect(() => {
    if (activeWorkspaceId) {
      dispatch(
        fetchTasks({
          workspaceId: activeWorkspaceId,
          query: {
            folderId: selectedFolderId || undefined,
            unfiledOnly: unfiledOnly || undefined,
            includeDescendants: selectedFolderIsParent,
            rootOnly: true,
            includeSubtasks: true,
            includeSubtaskSummary: true,
            datePreset: datePresetView !== 'all' ? datePresetView : undefined,
            startDate: dateRange?.startDate || undefined,
            endDate: dateRange?.endDate || undefined,
          },
        }),
      );
    }
  }, [
    activeWorkspaceId,
    selectedFolderId,
    selectedFolderIsParent,
    unfiledOnly,
    datePresetView,
    dateRange,
    dispatch,
  ]);

  useEffect(() => {
    const workspaceTasks = activeWorkspaceId
      ? tasks.filter((task) => task.workspaceId === activeWorkspaceId)
      : [];

    if (!activeWorkspaceId || workspaceTasks.length === 0) {
      setDeliveryTraceStateByTaskId({});
      return;
    }

    let isCancelled = false;

    setDeliveryTraceStateByTaskId(
      Object.fromEntries(
        workspaceTasks.map((task) => [
          task.id,
          {
            trace: null,
            isLoading: true,
            error: null,
            permissionDenied: false,
          },
        ]),
      ),
    );

    workspaceTasks.forEach((task) => {
      void traceabilityService
        .getParentTaskDeliveryTrace(activeWorkspaceId, task.id)
        .then((trace) => {
          if (isCancelled) return;
          setDeliveryTraceStateByTaskId((current) => ({
            ...current,
            [task.id]: {
              trace,
              isLoading: false,
              error: null,
              permissionDenied: false,
            },
          }));
        })
        .catch((error: unknown) => {
          if (isCancelled) return;
          const status =
            typeof error === 'object' && error !== null && 'status' in error
              ? Number(error.status)
              : undefined;
          setDeliveryTraceStateByTaskId((current) => ({
            ...current,
            [task.id]: {
              trace: null,
              isLoading: false,
              error:
                status === 403
                  ? null
                  : error instanceof Error
                    ? error.message
                    : 'Jejak delivery tidak tersedia',
              permissionDenied: status === 403,
            },
          }));
        });
    });

    return () => {
      isCancelled = true;
    };
  }, [activeWorkspaceId, tasks]);

  const loadWorkspaceData = useCallback(async () => {
    if (!activeWorkspaceId) return;
    try {
      await Promise.all([
        dispatch(fetchFolderTree(activeWorkspaceId)).unwrap(),
        dispatch(
          fetchTasks({
            workspaceId: activeWorkspaceId,
            query: {
              folderId: selectedFolderId || undefined,
              unfiledOnly: unfiledOnly || undefined,
              includeDescendants: selectedFolderIsParent,
              rootOnly: true,
              includeSubtasks: true,
              includeSubtaskSummary: true,
              datePreset: datePresetView !== 'all' ? datePresetView : undefined,
              startDate: dateRange?.startDate || undefined,
              endDate: dateRange?.endDate || undefined,
            },
          }),
        ).unwrap(),
      ]);
    } catch (error) {
      dispatch(
        enqueueSnackbar(
          error instanceof Error ? error.message : 'Data workspace gagal dimuat ulang.',
          'error',
        ),
      );
    }
  }, [
    activeWorkspaceId,
    selectedFolderId,
    selectedFolderIsParent,
    unfiledOnly,
    datePresetView,
    dateRange,
    dispatch,
  ]);

  const handleSelectFolder = (folderId: string | null) => {
    setIsMobileFolderDrawerOpen(false);
    updateTaskHubQuery({ folderId, unfiledOnly: false });
  };

  const handleSelectUnfiled = () => {
    setIsMobileFolderDrawerOpen(false);
    updateTaskHubQuery({ folderId: null, unfiledOnly: true });
  };

  const handleSelectViewMode = (mode: TaskHubViewMode) => {
    updateTaskHubQuery({ viewMode: mode });
  };

  const handleOpenTask = (taskId: string) => {
    updateTaskHubQuery({ taskId });
  };

  // Feature (task induk) dibuka sebagai halaman; subtask tetap lewat panel yang ada (P2b).
  const handleSelectTask = (task: Task) => {
    if (task.parentTaskId) {
      handleOpenTask(task.id);
      return;
    }
    navigate(`/work/features/${task.id}`, {
      state: { returnTo: `${location.pathname}${location.search}` },
    });
  };

  const handleCloseTask = () => {
    updateTaskHubQuery({ taskId: null });
  };

  const handleCreateFolder = async (name: string, parentFolderId?: string) => {
    if (!activeWorkspaceId) return;
    try {
      await dispatch(
        createFolderThunk({ workspaceId: activeWorkspaceId, input: { name, parentFolderId } }),
      ).unwrap();
      dispatch(enqueueSnackbar(`Folder "${name}" berhasil dibuat.`, 'success'));
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Folder gagal dibuat.', 'error'),
      );
    }
  };

  const handleRenameFolder = async (folderId: string, newName: string) => {
    if (!activeWorkspaceId) return;
    try {
      await dispatch(
        updateFolderThunk({ workspaceId: activeWorkspaceId, folderId, input: { name: newName } }),
      ).unwrap();
      dispatch(enqueueSnackbar('Nama folder berhasil diubah.', 'success'));
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Nama folder gagal diubah.', 'error'),
      );
    }
  };

  const handleArchiveFolder = async (folderId: string) => {
    if (!activeWorkspaceId) return;
    try {
      await dispatch(archiveFolderThunk({ workspaceId: activeWorkspaceId, folderId })).unwrap();
      dispatch(enqueueSnackbar('Folder berhasil diarsipkan.', 'success'));
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Folder gagal diarsipkan.', 'error'),
      );
    }
  };

  // Client-side search, status filter, and involvement filter
  const visibleTasks = useMemo(() => {
    return hubTasks.filter((task) => {
      const matchesSearch =
        !debouncedSearchQuery ||
        task.title.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        task.id.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        Boolean(
          task.description &&
          task.description.toLowerCase().includes(debouncedSearchQuery.toLowerCase()),
        );

      const matchesStatus = statusFilter === 'ALL' || task.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || task.priority === priorityFilter;

      const matchesInvolvement =
        involvementFilter === 'all' ||
        Boolean(
          currentUserId &&
          (task.reporterId === currentUserId ||
            task.assigneeId === currentUserId ||
            task.subtasks?.some((st) => st.assigneeId === currentUserId)),
        );

      return matchesSearch && matchesStatus && matchesPriority && matchesInvolvement;
    });
  }, [
    hubTasks,
    debouncedSearchQuery,
    statusFilter,
    priorityFilter,
    involvementFilter,
    currentUserId,
  ]);

  const membersByUserId = useMemo(() => {
    const map: Record<string, { name: string; role?: string }> = {};
    for (const member of workspaceMembers) {
      if (activeWorkspaceId && member.workspaceId !== activeWorkspaceId) continue;
      const name = member.user?.name?.trim() || member.user?.email?.trim();
      if (name) {
        map[member.userId] = { name, role: member.role };
      }
    }
    return map;
  }, [workspaceMembers, activeWorkspaceId]);

  const handleOpenCreateFeature = useCallback((initialTitle = '') => {
    setQuickCreateTitle(initialTitle);
    setIsIdeaModalOpen(true);
  }, []);

  const handleOpenSubtaskCreate = useCallback(
    (feature: Task) => {
      navigate(`/work/features/${feature.id}?tahap=task`, {
        state: { returnTo: `${location.pathname}${location.search}` },
      });
    },
    [navigate, location.pathname, location.search],
  );

  const activeListGroupKeys = useMemo(() => {
    if (listGroupBy === 'priority') {
      return Array.from(new Set(visibleTasks.map((task) => task.priority)));
    }
    if (listGroupBy === 'folder') {
      return Array.from(new Set(visibleTasks.map((task) => task.folderId || '__unfiled__')));
    }
    return Array.from(new Set(visibleTasks.map((task) => task.status)));
  }, [visibleTasks, listGroupBy]);

  const isAllListGroupsCollapsed =
    activeListGroupKeys.length > 0 &&
    activeListGroupKeys.every((key) => collapsedListGroups.has(key));

  const handleToggleCollapseAllGroups = useCallback(() => {
    if (isAllListGroupsCollapsed) {
      setCollapsedListGroups(new Set());
    } else {
      setCollapsedListGroups(new Set(activeListGroupKeys));
    }
  }, [isAllListGroupsCollapsed, activeListGroupKeys]);

  const selectedFolderName = unfiledOnly
    ? 'Tanpa Folder'
    : selectedFolderNode
      ? selectedFolderNode.name
      : 'Semua Task Workspace';

  const userRole = (activeWorkspace?.role || activeWorkspace?.myRole || '').toLowerCase();
  const canCreateTask = ['owner', 'admin', 'po'].includes(userRole);

  const hubSummary = useMemo(() => {
    const totalFeatures = hubTasks.length;
    const totalSubtasks = hubTasks.reduce(
      (sum, task) => sum + (task.subtaskSummary?.total ?? task.subtasks?.length ?? 0),
      0,
    );
    const doneCount = hubTasks.filter((task) => task.status === 'done').length;
    const donePercentage = totalFeatures > 0 ? Math.round((doneCount / totalFeatures) * 100) : 0;
    const urgentCount = hubTasks.filter((task) => task.priority === 'urgent').length;
    return { totalFeatures, totalSubtasks, donePercentage, urgentCount };
  }, [hubTasks]);

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Top Header */}
      <TaskHubHeader
        workspaceName={activeWorkspace?.name || 'Workspace'}
        canCreateTask={canCreateTask}
        summary={hubSummary}
        onCreateFeature={() => handleOpenCreateFeature('')}
        onOpenMobileFolders={() => setIsMobileFolderDrawerOpen(true)}
      />

      {/* Desktop folder navigation lives in the global sidebar; the drawer remains for mobile. */}
      <div className="space-y-4">
        <Card className="border-stone-200/90 p-3 dark:border-stone-800 dark:bg-[#1C1A19] sm:px-4 sm:py-3">
          <TaskHubControlsBar
            selectedFolderName={selectedFolderName}
            visibleTasksCount={visibleTasks.length}
            searchQuery={searchQuery}
            onSearchChange={(value) => updateTaskHubQuery({ searchQuery: value }, true)}
            onSearchClear={() => updateTaskHubQuery({ searchQuery: '' }, true)}
            viewMode={viewMode}
            onViewModeChange={handleSelectViewMode}
            dateRange={dateRange}
            onDateRangeChange={(range) => updateTaskHubQuery({ dateRange: range })}
            statusFilter={statusFilter}
            onStatusFilterChange={(value) => updateTaskHubQuery({ statusFilter: value })}
            statusFilters={statusFilters}
            priorityFilter={priorityFilter}
            onPriorityFilterChange={(value) => updateTaskHubQuery({ priorityFilter: value })}
            priorityFilters={priorityFilters}
            groupBy={listGroupBy}
            onGroupByChange={(mode) => {
              setListGroupBy(mode);
              setCollapsedListGroups(new Set());
            }}
            isAllCollapsed={isAllListGroupsCollapsed}
            onToggleCollapseAll={handleToggleCollapseAllGroups}
            involvementFilter={involvementFilter}
            onInvolvementFilterChange={(filter: TaskHubInvolvementFilter) =>
              updateTaskHubQuery({ involvementFilter: filter })
            }
          />
        </Card>

        {taskError && (
          <TaskHubErrorBanner
            error={taskError}
            onRetry={() => void loadWorkspaceData()}
            isRetrying={isTaskLoading}
          />
        )}

        {viewMode === 'table' ? (
          <TaskCollection
            tasks={visibleTasks}
            folders={folders}
            isLoading={isTaskLoading}
            error={taskError}
            selectedTaskId={selectedTaskId}
            deliveryTraceStateByTaskId={deliveryTraceStateByTaskId}
            releaseReadinessStateByTaskId={releaseReadinessStateByTaskId}
            membersByUserId={membersByUserId}
            canCreateFeature={canCreateTask}
            onQuickCreateFeature={handleOpenCreateFeature}
            onOpenSubtaskCreate={handleOpenSubtaskCreate}
            groupBy={listGroupBy}
            onGroupByChange={setListGroupBy}
            collapsedGroups={collapsedListGroups}
            onCollapsedGroupsChange={setCollapsedListGroups}
            onSelect={handleSelectTask}
          />
        ) : (
          <Card className="border-stone-200/90 p-3 dark:border-stone-800 dark:bg-[#1C1A19] sm:p-5">
            {viewMode === 'kanban' ? (
              <TaskHubKanbanBoard
                workspaceId={activeWorkspaceId}
                features={visibleTasks}
                folders={folders}
                membersByUserId={membersByUserId}
                releaseReadinessStateByTaskId={releaseReadinessStateByTaskId}
                selectedFeatureId={kanbanFeatureId}
                isLoadingFeatures={isTaskLoading}
                defaultBoardMode={kanbanFeatureId ? 'subtasks' : 'features'}
                canCreateFeature={canCreateTask}
                onQuickCreateFeature={handleOpenCreateFeature}
                onSelectFeature={(featureId) => updateTaskHubQuery({ kanbanFeatureId: featureId })}
                onSelect={handleSelectTask}
              />
            ) : (
              <TaskHubSchedule
                tasks={visibleTasks}
                folders={folders}
                isLoading={isTaskLoading}
                onSelect={handleSelectTask}
              />
            )}
          </Card>
        )}
      </div>

      <Drawer
        isOpen={isMobileFolderDrawerOpen}
        onClose={() => setIsMobileFolderDrawerOpen(false)}
        title="Folder"
        subtitle="Choose an initiative or workstream."
        width="sm"
      >
        <FolderTree
          folders={folders}
          selectedFolderId={selectedFolderId}
          isUnfiledSelected={unfiledOnly}
          totalTasks={hubTasks.length}
          isLoading={isFolderLoading}
          error={folderError}
          userRole={activeWorkspace?.role}
          onSelectFolder={handleSelectFolder}
          onSelectUnfiled={handleSelectUnfiled}
          onCreateFolder={handleCreateFolder}
          onRenameFolder={handleRenameFolder}
          onArchiveFolder={handleArchiveFolder}
          onRetry={() => activeWorkspaceId && dispatch(fetchFolderTree(activeWorkspaceId))}
        />
      </Drawer>

      {/* Task Detail Drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        folders={folders}
        pendingTaskId={selectedTaskId}
        detailLoadError={detailLoadingTaskId === selectedTaskId ? null : detailError}
        onRetryDetail={() => {
          if (activeWorkspaceId && selectedTaskId) {
            void dispatch(
              fetchTaskById({ workspaceId: activeWorkspaceId, taskId: selectedTaskId }),
            );
          }
        }}
        releaseReadinessState={
          selectedTask
            ? releaseReadinessStateByTaskId[selectedTask.parentTaskId || selectedTask.id]
            : undefined
        }
        onClose={handleCloseTask}
        onNavigateToTask={(nextTaskId) => handleOpenTask(nextTaskId)}
        onDataChanged={() => {
          void loadWorkspaceData();
          reloadReleaseReadiness();
        }}
      />

      {/* Buat Feature: Feature Spec versi 1 lalu tahap Plan (P5a AC-5.1, SINGLE-FEATURE-ENTRY) */}
      <FeatureSpecCreateModal
        isOpen={isIdeaModalOpen}
        workspaceId={activeWorkspaceId}
        folderId={selectedFolderId}
        initialTitle={quickCreateTitle}
        onClose={() => {
          setIsIdeaModalOpen(false);
          setQuickCreateTitle('');
        }}
        onCreated={(spec) => {
          setIsIdeaModalOpen(false);
          setQuickCreateTitle('');
          void loadWorkspaceData();
          navigate(`/work/features/${spec.featureTaskId}?tahap=plan`, {
            state: { returnTo: `${location.pathname}${location.search}` },
          });
        }}
      />
    </div>
  );
};
