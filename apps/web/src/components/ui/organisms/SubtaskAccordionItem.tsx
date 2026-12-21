import { useFeatureScheduleRange } from '../../../lib/hooks/useFeatureScheduleRange';
import { FeatureScheduleRange } from '../molecules/FeatureScheduleConstraint';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  FileText,
  MessageSquare,
  Settings,
  AlertCircle,
  Trash2,
  Undo2,
  ArrowUpRight,
} from 'lucide-react';
import type {
  Task,
  TaskPriority,
  TaskComment,
  DeliveryArea,
  DeveloperSpecialty,
  Requirement,
  TaskEffort,
  TaskRequirementLink,
} from '@qlick/contracts';
import { developerSupportsDeliveryArea, getTaskScheduleValidationIssue } from '@qlick/contracts';
import {
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  useAccordion,
} from '../atoms/Accordion';
import { SubtaskSummaryRow } from '../molecules/SubtaskSummaryRow';
import { SubtaskDescriptionEditor } from '../molecules/SubtaskDescriptionEditor';
import { SubtaskCommentBox } from '../molecules/SubtaskCommentBox';
import { Tabs, TabItem } from '../molecules/Tabs';
import { Button } from '../atoms/Button';
import { Select } from '../atoms/Select';
import { Input } from '../atoms/Input';
import { Checkbox } from '../atoms/Checkbox';
import { Skeleton } from '../atoms/Skeleton';
import { LoadingSpinner } from '../atoms/LoadingSpinner';
import { Alert } from '../atoms/Alert';
import { Modal } from '../molecules/Modal';
import { taskService } from '../../../lib/api/taskService';
import { requirementService } from '../../../lib/api/requirementService';
import { useAssignmentConflictPreview } from '../../../lib/hooks/useAssignmentConflictPreview';
import { AssignmentConflictBanner } from '../molecules/AssignmentConflictBanner';
import { EffortPicker } from '../molecules/EffortPicker';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { enqueueSnackbar } from '../../../store/uiSlice';
import { useRealtimeEvents } from '../../../hooks/useRealtimeEvents';
import { getIndonesianTaskScheduleMessage } from '../../../lib/i18n/indonesianCopy';

export interface SubtaskAccordionItemProps {
  subtask: Task;
  workspaceId: string;
  currentUserId?: string;
  eligibleRequirements?: Requirement[];
  members?: Array<{
    userId: string;
    role: string;
    specialties?: DeveloperSpecialty[];
    user?: { name?: string; email?: string };
  }>;
  canMutate?: boolean;
  canPlan?: boolean;
  requirementCodes?: string[];
  initialUnreadCount?: number;
  onClearUnread?: () => void;
  onOpenSubtaskPage?: (subtaskId: string) => void;
  onSubtaskUpdated?: (updated: Task) => void;
  onSubtaskDeleted?: (subtaskId: string) => void;
}

export const SubtaskAccordionItem: React.FC<SubtaskAccordionItemProps> = ({
  subtask,
  workspaceId,
  currentUserId,
  eligibleRequirements,
  members = [],
  canMutate = true,
  canPlan = false,
  requirementCodes = [],
  initialUnreadCount = 0,
  onClearUnread,
  onOpenSubtaskPage,
  onSubtaskUpdated,
  onSubtaskDeleted,
}) => {
  const dispatch = useAppDispatch();
  const accordionContext = useAccordion();
  const isItemExpanded = accordionContext?.expandedItems.includes(subtask.id) || false;
  const [activeTab, setActiveTab] = useState<'description' | 'discussion' | 'settings'>(
    'description',
  );

  const activeWorkspace = useAppSelector((state) =>
    state.workspace.workspaces.find(
      (w) => w.id === (workspaceId || state.workspace.activeWorkspaceId),
    ),
  );
  const currentUserRole =
    members.find((m) => m.userId === currentUserId)?.role || activeWorkspace?.role;
  const isPlanner = Boolean(currentUserRole && ['owner', 'admin', 'po'].includes(currentUserRole));

  // Subtask local comments data
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [hasUnreadComment, setHasUnreadComment] = useState(initialUnreadCount > 0);
  const [unreadCommentCount, setUnreadCommentCount] = useState(initialUnreadCount);

  // Subtask covered requirements data
  const [eligibleRequirementsList, setEligibleRequirementsList] = useState<Requirement[]>(
    eligibleRequirements || [],
  );
  const [selectedRequirementIds, setSelectedRequirementIds] = useState<string[]>([]);
  const [initialLinkedRequirementIds, setInitialLinkedRequirementIds] = useState<string[]>([]);
  const [isRequirementsLoading, setIsRequirementsLoading] = useState(false);
  const [requirementsError, setRequirementsError] = useState<string | null>(null);
  const hasLoadedRequirementsRef = useRef(false);

  useEffect(() => {
    if (initialUnreadCount > 0) {
      setHasUnreadComment(true);
      setUnreadCommentCount(initialUnreadCount);
    }
  }, [initialUnreadCount]);

  // Connect realtime SSE event listener for subtask discussions
  useRealtimeEvents({
    workspaceId,
    enableToast: false,
    onCommentCreated: (payload) => {
      if (payload.taskId !== subtask.id) return;
      setComments((prev) => {
        if (!payload.comment.parentCommentId) {
          const exists = prev.some((c) => c.id === payload.comment.id);
          if (exists) return prev;
          return [...prev, payload.comment];
        }

        // If comment is a thread reply, nest under parent comment
        let matchedParent = false;
        const updated = prev.map((parent) => {
          if (parent.id === payload.comment.parentCommentId) {
            matchedParent = true;
            const replies = parent.replies || [];
            const exists = replies.some((r) => r.id === payload.comment.id);
            if (exists) return parent;
            return {
              ...parent,
              replies: [...replies, payload.comment],
            };
          }
          return parent;
        });

        if (!matchedParent) {
          const exists = prev.some((c) => c.id === payload.comment.id);
          if (exists) return prev;
          return [...prev, payload.comment];
        }

        return updated;
      });
      const isFromOtherUser = !currentUserId || payload.authorId !== currentUserId;
      if (isFromOtherUser && (!isItemExpanded || activeTab !== 'discussion')) {
        setHasUnreadComment(true);
        setUnreadCommentCount((prev) => prev + 1);
      }
    },
    onCommentUpdated: (payload) => {
      if (payload.taskId !== subtask.id) return;
      setComments((prev) =>
        prev.map((c) => {
          if (c.id === payload.comment.id) {
            return {
              ...c,
              ...payload.comment,
              body: payload.comment.body,
              editedAt: payload.comment.editedAt,
            };
          }
          if (c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) =>
                r.id === payload.comment.id
                  ? {
                      ...r,
                      ...payload.comment,
                      body: payload.comment.body,
                      editedAt: payload.comment.editedAt,
                    }
                  : r,
              ),
            };
          }
          return c;
        }),
      );
    },
    onCommentDeleted: (payload) => {
      if (payload.taskId !== subtask.id) return;
      setComments((prev) =>
        prev
          .filter((c) => c.id !== payload.commentId)
          .map((c) => ({
            ...c,
            replies: c.replies ? c.replies.filter((r) => r.id !== payload.commentId) : [],
          })),
      );
    },
  });

  // Settings / Meta local states
  const [priority, setPriority] = useState<TaskPriority>(subtask.priority);
  const [effort, setEffort] = useState<TaskEffort | null>(subtask.effort ?? null);
  const [assigneeId, setAssigneeId] = useState(subtask.assigneeId || '');
  const [startDate, setStartDate] = useState(subtask.startDate || '');
  const [dueDate, setDueDate] = useState(subtask.dueDate || '');
  const [reviewNotes, setReviewNotes] = useState(subtask.reviewNotes || '');
  const [deliveryArea, setDeliveryArea] = useState<DeliveryArea | ''>(subtask.deliveryArea || '');
  const [assigneeClearedForArea, setAssigneeClearedForArea] = useState<DeliveryArea | null>(null);
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const { range: featureRange, refreshAfterError } = useFeatureScheduleRange(
    workspaceId,
    subtask.parentTaskId,
    subtask.featureScheduleConstraint?.featureStartDate,
    subtask.featureScheduleConstraint?.featureDueDate,
  );
  const [isReleasing, setIsReleasing] = useState(false);
  // ADR-038: open work waits in the matching Developer/QA queue; Planner may return work there.
  const isOpenAssignment = subtask.assignmentMode === 'open';
  const canRelease =
    canMutate &&
    isPlanner &&
    !isOpenAssignment &&
    Boolean(subtask.deliveryArea) &&
    subtask.status !== 'done' &&
    subtask.status !== 'canceled';

  const handleRelease = async () => {
    setIsReleasing(true);
    try {
      const updated = await taskService.releaseTask(workspaceId, subtask.id, {
        expectedUpdatedAt: subtask.updatedAt,
      });
      setAssigneeId('');
      onSubtaskUpdated?.(updated);
      dispatch(enqueueSnackbar('Subtask dilepas ke antrean terbuka.', 'success'));
    } catch (error) {
      const status = (error as { status?: number }).status;
      dispatch(
        enqueueSnackbar(
          status === 409
            ? 'Subtask baru berubah atau sudah terbuka. Muat ulang lalu coba lagi.'
            : error instanceof Error
              ? error.message
              : 'Subtask tidak dapat dilepas.',
          'error',
        ),
      );
    } finally {
      setIsReleasing(false);
    }
  };
  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] = useState(false);
  const [isDeletingSubtask, setIsDeletingSubtask] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scheduleIssue = getTaskScheduleValidationIssue(startDate, dueDate);
  // Early hint only: the bounds come from the backend and the server stays authoritative on save.
  const hasFeatureBounds =
    subtask.featureScheduleConstraint?.status !== 'ignored' &&
    Boolean(featureRange.startDate && featureRange.dueDate);
  const scheduleDraftChanged =
    startDate !== (subtask.startDate || '') || dueDate !== (subtask.dueDate || '');
  const isOutsideFeatureBounds = (value: string) =>
    Boolean(
      value &&
      featureRange.startDate &&
      featureRange.dueDate &&
      (value < featureRange.startDate || value > featureRange.dueDate),
    );
  const featureRangeIssueMessage =
    hasFeatureBounds &&
    scheduleDraftChanged &&
    !scheduleIssue &&
    (isOutsideFeatureBounds(startDate) || isOutsideFeatureBounds(dueDate))
      ? `Jadwal Subtask harus di dalam rentang Feature ${featureRange.startDate}–${featureRange.dueDate}.`
      : null;

  useEffect(() => {
    setPriority(subtask.priority);
    setEffort(subtask.effort ?? null);
    setAssigneeId(subtask.assigneeId || '');
    setStartDate(subtask.startDate || '');
    setDueDate(subtask.dueDate || '');
    setReviewNotes(subtask.reviewNotes || '');
    setDeliveryArea(subtask.deliveryArea || '');
    setAssigneeClearedForArea(null);
  }, [
    subtask.id,
    subtask.priority,
    subtask.assigneeId,
    subtask.startDate,
    subtask.dueDate,
    subtask.reviewNotes,
    subtask.deliveryArea,
  ]);

  const assigneeMember = members.find((m) => m.userId === subtask.assigneeId);
  const assigneeName = assigneeMember?.user?.name || assigneeMember?.user?.email;

  const currentAssigneeMember = members.find((m) => m.userId === assigneeId);
  const currentAssigneeName =
    currentAssigneeMember?.user?.name ||
    currentAssigneeMember?.user?.email ||
    currentAssigneeMember?.userId;

  const {
    preview: conflictPreview,
    isLoading: isConflictLoading,
    error: conflictError,
    refetch: refetchConflict,
  } = useAssignmentConflictPreview({
    workspaceId,
    assigneeId,
    startDate,
    dueDate,
    excludeSubtaskId: subtask.id,
    enabled:
      isItemExpanded &&
      isPlanner &&
      activeTab === 'settings' &&
      Boolean(assigneeId && startDate && dueDate && !scheduleIssue),
  });

  const isMemberEligibleForArea = React.useCallback(
    (member: { role: string; specialties?: DeveloperSpecialty[] }, area: DeliveryArea) => {
      if (['owner', 'admin', 'po'].includes(member.role)) return true;
      if (area === 'frontend' || area === 'backend' || area === 'mobile' || area === 'fullstack') {
        return (
          member.role === 'dev' && developerSupportsDeliveryArea(member.specialties || [], area)
        );
      }
      if (area === 'qa') return member.role === 'qa';
      return true;
    },
    [],
  );

  const filteredMembers = React.useMemo(() => {
    const area = deliveryArea || subtask.deliveryArea;
    if (!area) return members;
    return members.filter((m) => isMemberEligibleForArea(m, area));
  }, [members, deliveryArea, subtask.deliveryArea, isMemberEligibleForArea]);

  // The dropdown must always show the person that Save will send. When the area changes and the
  // selected member no longer fits it, clear the selection instead of keeping a hidden value.
  const handleDeliveryAreaChange = (nextArea: DeliveryArea | '') => {
    setDeliveryArea(nextArea);
    const selected = members.find((m) => m.userId === assigneeId);
    if (nextArea && selected && !isMemberEligibleForArea(selected, nextArea)) {
      setAssigneeId('');
      setAssigneeClearedForArea(nextArea);
    } else {
      setAssigneeClearedForArea(null);
    }
  };
  const selectedAssigneeOutsideList =
    assigneeId && !filteredMembers.some((m) => m.userId === assigneeId)
      ? members.find((m) => m.userId === assigneeId)
      : undefined;

  // Load comments for this subtask
  const loadSubtaskData = async () => {
    if (isLoadingData) return;
    setIsLoadingData(true);
    setLoadError(null);
    try {
      const commsRes = await taskService.listTaskComments(workspaceId, subtask.id);
      setComments(commsRes.comments || []);
      setHasLoadedData(true);
    } catch (err) {
      console.error('Failed to load subtask workspace data', err);
      setLoadError('Detail Subtask gagal dimuat.');
    } finally {
      setIsLoadingData(false);
    }
  };

  const loadRequirementData = useCallback(async () => {
    if (!workspaceId || !subtask.id) return;
    setIsRequirementsLoading(true);
    setRequirementsError(null);
    try {
      const promises: [Promise<TaskRequirementLink[]>, Promise<Requirement[]>] = [
        requirementService.listTaskRequirementLinks(workspaceId, subtask.id),
        eligibleRequirements && eligibleRequirements.length > 0
          ? Promise.resolve(eligibleRequirements)
          : subtask.parentTaskId
            ? Promise.all([
                requirementService.listRequirements(workspaceId),
                requirementService.listTaskRequirementLinks(workspaceId, subtask.parentTaskId),
              ]).then(([allReqs, parentLinks]) => {
                const parentLinkedIds = new Set(
                  (parentLinks || []).map((l: TaskRequirementLink) => l.requirementId),
                );
                return (allReqs || []).filter(
                  (r: Requirement) => r.status === 'active' && parentLinkedIds.has(r.id),
                );
              })
            : Promise.resolve([]),
      ];

      const [subtaskLinks, eligible] = await Promise.all(promises);
      const linkedIds = (subtaskLinks || []).map((l: TaskRequirementLink) => l.requirementId);
      setInitialLinkedRequirementIds(linkedIds);
      setSelectedRequirementIds(linkedIds);
      setEligibleRequirementsList(eligible || []);
      hasLoadedRequirementsRef.current = true;
    } catch (err) {
      setRequirementsError(
        err instanceof Error ? err.message : 'Requirement tertaut gagal dimuat.',
      );
    } finally {
      setIsRequirementsLoading(false);
    }
  }, [workspaceId, subtask.id, subtask.parentTaskId, eligibleRequirements]);

  useEffect(() => {
    if (isItemExpanded && !hasLoadedData && !isLoadingData) {
      void loadSubtaskData();
    }
  }, [isItemExpanded, hasLoadedData, isLoadingData]);

  useEffect(() => {
    if (isItemExpanded && activeTab === 'settings' && !hasLoadedRequirementsRef.current) {
      void loadRequirementData();
    }
  }, [isItemExpanded, activeTab, loadRequirementData]);

  useEffect(() => {
    if (eligibleRequirements && eligibleRequirements.length > 0) {
      setEligibleRequirementsList(eligibleRequirements);
    }
  }, [eligibleRequirements]);

  const handleSaveDescription = async (newDescription: string) => {
    try {
      const updated = await taskService.updateTask(workspaceId, subtask.id, {
        description: newDescription,
      });
      dispatch(enqueueSnackbar('Deskripsi Subtask berhasil disimpan', 'success'));
      onSubtaskUpdated?.(updated);
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Deskripsi gagal disimpan', 'error'),
      );
      throw err;
    }
  };

  const handlePostComment = async (body: string, parentCommentId?: string | null) => {
    try {
      const newComment = await taskService.createTaskComment(workspaceId, subtask.id, {
        body,
        mentionedUserIds: [],
        parentCommentId: parentCommentId || undefined,
      });
      setComments((prev) => {
        const exists = prev.some((c) => c.id === newComment.id);
        if (exists) return prev;
        return [...prev, newComment];
      });
      dispatch(enqueueSnackbar('Note added to subtask', 'success'));
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Catatan gagal dikirim', 'error'),
      );
      throw err;
    }
  };

  const handleUpdateComment = async (commentId: string, body: string) => {
    try {
      const updated = await taskService.updateTaskComment(workspaceId, subtask.id, commentId, {
        body,
      });
      setComments((prev) =>
        prev.map((c) => {
          if (c.id === commentId) {
            return {
              ...c,
              ...updated,
              body,
              editedAt: updated.editedAt || new Date().toISOString(),
            };
          }
          if (c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) =>
                r.id === commentId
                  ? {
                      ...r,
                      ...updated,
                      body,
                      editedAt: updated.editedAt || new Date().toISOString(),
                    }
                  : r,
              ),
            };
          }
          return c;
        }),
      );
      dispatch(enqueueSnackbar('Comment updated', 'success'));
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Komentar gagal diperbarui', 'error'),
      );
      throw err;
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await taskService.deleteTaskComment(workspaceId, subtask.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      dispatch(enqueueSnackbar('Comment deleted', 'success'));
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Komentar gagal dihapus', 'error'),
      );
      throw err;
    }
  };

  const scheduleIssueMessage = getIndonesianTaskScheduleMessage(scheduleIssue);

  const handleSaveMeta = async () => {
    if (scheduleIssue) {
      dispatch(enqueueSnackbar(scheduleIssueMessage || 'Jadwal Subtask belum valid.', 'error'));
      return;
    }
    if (featureRangeIssueMessage) {
      dispatch(enqueueSnackbar(featureRangeIssueMessage, 'error'));
      return;
    }
    setMetaError(null);
    setIsSavingMeta(true);
    try {
      const updated = await taskService.updateTask(workspaceId, subtask.id, {
        priority,
        ...(effort !== (subtask.effort ?? null) ? { effort } : {}),
        assigneeId: assigneeId || null,
        startDate: startDate || null,
        dueDate: dueDate || null,
        reviewNotes: reviewNotes || null,
        deliveryArea: deliveryArea === '' ? undefined : deliveryArea,
      });

      let requirementsChanged = false;
      if (hasLoadedRequirementsRef.current) {
        const toLink = selectedRequirementIds.filter(
          (id) => !initialLinkedRequirementIds.includes(id),
        );
        const toUnlink = initialLinkedRequirementIds.filter(
          (id) => !selectedRequirementIds.includes(id),
        );

        if (toLink.length > 0 || toUnlink.length > 0) {
          requirementsChanged = true;
          await Promise.all([
            ...toLink.map((reqId) =>
              requirementService.linkRequirement(workspaceId, subtask.id, reqId),
            ),
            ...toUnlink.map((reqId) =>
              requirementService.unlinkRequirement(workspaceId, subtask.id, reqId),
            ),
          ]);
          setInitialLinkedRequirementIds([...selectedRequirementIds]);
        }
      }

      dispatch(
        enqueueSnackbar(
          requirementsChanged
            ? 'Detail Subtask dan tautan Requirement berhasil diperbarui'
            : 'Detail Subtask berhasil diperbarui',
          'success',
        ),
      );
      onSubtaskUpdated?.(updated);
    } catch (err) {
      setMetaError(err instanceof Error ? err.message : 'Detail gagal diperbarui');
      await refreshAfterError(err);
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Detail gagal diperbarui', 'error'),
      );
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleDeleteSubtask = async () => {
    if (!canPlan || isDeletingSubtask) return;

    setIsDeletingSubtask(true);
    try {
      await taskService.deleteTask(workspaceId, subtask.id);
      setIsDeleteConfirmationOpen(false);
      dispatch(enqueueSnackbar(`Subtask "${subtask.title}" deleted.`, 'success'));
      onSubtaskDeleted?.(subtask.id);
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Subtask gagal dihapus', 'error'),
      );
    } finally {
      setIsDeletingSubtask(false);
    }
  };

  const handleAccordionOpen = () => {
    if (!hasLoadedData) {
      void loadSubtaskData();
    }
    if (activeTab === 'discussion') {
      setHasUnreadComment(false);
      setUnreadCommentCount(0);
      onClearUnread?.();
    }
  };

  const handleTabChange = (t: string) => {
    setActiveTab(t as 'description' | 'discussion' | 'settings');
    if (t === 'discussion') {
      setHasUnreadComment(false);
      setUnreadCommentCount(0);
      onClearUnread?.();
    }
  };

  const totalCommentsCount = React.useMemo(() => {
    let count = comments.length;
    for (const c of comments) {
      if (c.replies && c.replies.length > 0) {
        count += c.replies.length;
      }
    }
    return count;
  }, [comments]);

  const tabs: TabItem[] = [
    {
      id: 'description',
      label: 'Deskripsi',
      icon: <FileText className="h-3.5 w-3.5" />,
    },
    {
      id: 'discussion',
      label: 'Diskusi',
      icon: <MessageSquare className="h-3.5 w-3.5" />,
      count: totalCommentsCount > 0 ? totalCommentsCount : undefined,
      badge: hasUnreadComment ? (
        <span
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-xs ring-1 ring-amber-500/50 animate-pulse"
          title={`${unreadCommentCount} pesan diskusi baru masuk`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-stone-950" />+{unreadCommentCount} Baru
        </span>
      ) : undefined,
    },
    {
      id: 'settings',
      label: 'Detail',
      icon: <Settings className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <AccordionItem id={subtask.id}>
      <div className="flex items-stretch gap-1">
        <AccordionTrigger onClick={handleAccordionOpen} className="min-w-0 flex-1">
          <SubtaskSummaryRow
            subtask={subtask}
            assigneeName={assigneeName}
            requirementCodes={requirementCodes}
            commentCount={totalCommentsCount}
            hasUnreadComment={hasUnreadComment}
            unreadCommentCount={unreadCommentCount}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
          />
        </AccordionTrigger>
        {onOpenSubtaskPage && (
          <div className="flex items-center pr-2">
            <button
              type="button"
              onClick={() => onOpenSubtaskPage(subtask.id)}
              aria-label="Buka halaman penuh"
              title={`Buka halaman ${subtask.title}`}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] dark:text-stone-500 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <AccordionContent>
        {isLoadingData && !hasLoadedData ? (
          <div className="flex items-center justify-center py-6 gap-2 text-xs text-stone-500">
            <LoadingSpinner size="sm" />
            <span>Memuat workspace Subtask...</span>
          </div>
        ) : loadError ? (
          <div className="p-3 text-rose-500 text-xs">{loadError}</div>
        ) : (
          <div className="space-y-3.5">
            {/* Reviewer Notes Banner if Changes Requested */}
            {subtask.reviewNotes && (
              <div className="p-2.5 rounded-xl bg-rose-50/90 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900/60 text-rose-900 dark:text-rose-200 space-y-1 text-xs">
                <span className="font-bold flex items-center gap-1 text-xs uppercase tracking-wider text-rose-700 dark:text-rose-300">
                  <AlertCircle className="h-3.5 w-3.5" /> Reviewer Notes:
                </span>
                <p className="leading-relaxed">{subtask.reviewNotes}</p>
              </div>
            )}

            {/* Inner Subtask Tabs + Open Full Page link */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-1">
              <Tabs
                tabs={tabs}
                activeTabId={activeTab}
                onChange={handleTabChange}
                variant="underline"
                ariaLabel="Bagian detail Subtask"
              />
              {onOpenSubtaskPage && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onOpenSubtaskPage(subtask.id)}
                  rightIcon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
                  className="text-xs text-stone-600 dark:text-stone-300"
                >
                  Buka Halaman Subtask
                </Button>
              )}
            </div>

            {/* Tab 1: Description & Technical Guidance (Editable only by PO/Admin/Owner) */}
            {activeTab === 'description' && (
              <SubtaskDescriptionEditor
                description={subtask.description}
                onSave={handleSaveDescription}
                canEdit={canMutate && isPlanner}
                deliveryArea={subtask.deliveryArea}
              />
            )}

            {/* Tab 2: Discussion & Rich Media Chat */}
            {activeTab === 'discussion' && (
              <SubtaskCommentBox
                comments={comments}
                currentUserId={currentUserId}
                members={members}
                onPostComment={handlePostComment}
                onUpdateComment={handleUpdateComment}
                onDeleteComment={handleDeleteComment}
              />
            )}

            {/* Tab 3: Settings & Metadata (Editable only by PO/Admin/Owner) */}
            {activeTab === 'settings' && (
              <div className="space-y-3 p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-stone-600 dark:text-stone-400 font-bold mb-1">
                      Delivery Area
                    </label>
                    <Select
                      value={deliveryArea}
                      onChange={(e) =>
                        handleDeliveryAreaChange(e.target.value as DeliveryArea | '')
                      }
                      disabled={!canMutate || !isPlanner}
                    >
                      <option value="">Tidak ada</option>
                      <option value="frontend">Frontend</option>
                      <option value="backend">Backend</option>
                      <option value="mobile">Mobile</option>
                      <option value="fullstack">Fullstack</option>
                      <option value="qa">QA</option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-stone-600 dark:text-stone-400 font-bold mb-1">
                      Assignee
                    </label>
                    <Select
                      value={assigneeId}
                      onChange={(e) => {
                        setAssigneeId(e.target.value);
                        setAssigneeClearedForArea(null);
                      }}
                      disabled={!canMutate || !isPlanner}
                    >
                      <option value="">
                        {isOpenAssignment ? 'Terbuka — tersedia untuk diambil' : 'Belum ditugaskan'}
                      </option>
                      {selectedAssigneeOutsideList && (
                        <option value={selectedAssigneeOutsideList.userId}>
                          {selectedAssigneeOutsideList.user?.name ||
                            selectedAssigneeOutsideList.user?.email ||
                            selectedAssigneeOutsideList.userId}{' '}
                          ({selectedAssigneeOutsideList.role.toUpperCase()}) — tidak sesuai area
                        </option>
                      )}
                      {filteredMembers.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.user?.name || m.user?.email || m.userId} ({m.role.toUpperCase()})
                        </option>
                      ))}
                    </Select>
                    {assigneeClearedForArea && (
                      <p role="status" className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                        Assignee dikosongkan karena tidak sesuai area{' '}
                        {assigneeClearedForArea.toUpperCase()}. Pilih pelaksana baru sebelum
                        menyimpan.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-stone-600 dark:text-stone-400 font-bold mb-1">
                      Prioritas
                    </label>
                    <Select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TaskPriority)}
                      disabled={!canMutate || !isPlanner}
                    >
                      <option value="low">Rendah</option>
                      <option value="medium">Sedang</option>
                      <option value="high">Tinggi</option>
                      <option value="urgent">Mendesak</option>
                    </Select>
                  </div>

                  <div className="sm:col-span-2">
                    {subtask.featureScheduleConstraint && (
                      <FeatureScheduleRange
                        startDate={featureRange.startDate}
                        dueDate={featureRange.dueDate}
                      />
                    )}
                    {metaError && <Alert tone="error">{metaError}</Alert>}
                  </div>
                  <div>
                    <label
                      htmlFor={`subtask-start-date-${subtask.id}`}
                      className="block text-stone-600 dark:text-stone-400 font-bold mb-1"
                    >
                      Start Date
                    </label>
                    <Input
                      type="date"
                      id={`subtask-start-date-${subtask.id}`}
                      min={
                        subtask.featureScheduleConstraint?.status !== 'ignored'
                          ? featureRange.startDate || undefined
                          : undefined
                      }
                      max={
                        subtask.featureScheduleConstraint?.status !== 'ignored'
                          ? featureRange.dueDate || undefined
                          : undefined
                      }
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      disabled={!canMutate || !isPlanner}
                      aria-invalid={Boolean(scheduleIssue || featureRangeIssueMessage)}
                      aria-describedby={
                        scheduleIssue || featureRangeIssueMessage
                          ? `subtask-schedule-error-${subtask.id}`
                          : undefined
                      }
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`subtask-due-date-${subtask.id}`}
                      className="block text-stone-600 dark:text-stone-400 font-bold mb-1"
                    >
                      Due Date
                    </label>
                    <Input
                      type="date"
                      id={`subtask-due-date-${subtask.id}`}
                      min={
                        subtask.featureScheduleConstraint?.status !== 'ignored'
                          ? featureRange.startDate || undefined
                          : undefined
                      }
                      max={
                        subtask.featureScheduleConstraint?.status !== 'ignored'
                          ? featureRange.dueDate || undefined
                          : undefined
                      }
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      disabled={!canMutate || !isPlanner}
                      aria-invalid={Boolean(scheduleIssue || featureRangeIssueMessage)}
                      aria-describedby={
                        scheduleIssue || featureRangeIssueMessage
                          ? `subtask-schedule-error-${subtask.id}`
                          : undefined
                      }
                    />
                  </div>
                </div>
                <EffortPicker
                  id={`subtask-effort-${subtask.id}`}
                  value={effort}
                  onChange={setEffort}
                  disabled={!canMutate || !isPlanner}
                />
                {scheduleIssue && isPlanner && (
                  <p
                    id={`subtask-schedule-error-${subtask.id}`}
                    role="alert"
                    className="text-xs text-rose-600 dark:text-rose-400"
                  >
                    {scheduleIssueMessage}
                  </p>
                )}
                {featureRangeIssueMessage && isPlanner && (
                  <p
                    id={`subtask-schedule-error-${subtask.id}`}
                    role="alert"
                    className="text-xs text-rose-600 dark:text-rose-400"
                  >
                    {featureRangeIssueMessage}
                  </p>
                )}

                {/* Advisory Conflict Banner */}
                {!scheduleIssue && isPlanner && (
                  <AssignmentConflictBanner
                    preview={conflictPreview}
                    isLoading={isConflictLoading}
                    error={conflictError}
                    assigneeName={currentAssigneeName}
                    startDate={startDate}
                    dueDate={dueDate}
                    onRetry={refetchConflict}
                  />
                )}

                <div>
                  <label className="block text-stone-600 dark:text-stone-400 font-bold mb-1">
                    Reviewer Notes / Feedback
                  </label>
                  <Input
                    type="text"
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="e.g. Please add error handling for 422 before marking done"
                    disabled={!canMutate || !isPlanner}
                  />
                </div>

                {/* Requirements Covered Section */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        Requirement yang Dicakup
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Pilih Requirement aktif dari Feature induk yang dikerjakan oleh Subtask ini.
                      </p>
                    </div>
                    {hasLoadedRequirementsRef.current && (
                      <span className="text-[11px] font-bold text-stone-600 dark:text-stone-400">
                        {selectedRequirementIds.length} tertaut
                      </span>
                    )}
                  </div>

                  {isRequirementsLoading ? (
                    <div aria-label="Memuat Requirement tertaut" className="space-y-1.5">
                      <Skeleton className="h-9 w-full rounded-xl" />
                      <Skeleton className="h-9 w-full rounded-xl" />
                    </div>
                  ) : requirementsError ? (
                    <Alert tone="error">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <span>{requirementsError}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void loadRequirementData()}
                        >
                          Coba Lagi
                        </Button>
                      </div>
                    </Alert>
                  ) : eligibleRequirementsList.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50 p-3 text-xs text-stone-500 dark:border-stone-800 dark:bg-stone-950/50 dark:text-stone-400">
                      Belum ada Requirement aktif yang terhubung ke Feature ini. Tautkan atau buat
                      Requirement di tab Requirement terlebih dahulu.
                    </div>
                  ) : (
                    <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-stone-200 p-2.5 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/30">
                      {eligibleRequirementsList.map((requirement) => (
                        <Checkbox
                          key={requirement.id}
                          id={`subtask-${subtask.id}-req-${requirement.id}`}
                          label={`${requirement.code} — ${requirement.title}`}
                          checked={selectedRequirementIds.includes(requirement.id)}
                          disabled={!canMutate || !isPlanner}
                          onChange={() =>
                            setSelectedRequirementIds((current) =>
                              current.includes(requirement.id)
                                ? current.filter((id) => id !== requirement.id)
                                : [...current, requirement.id],
                            )
                          }
                          className="w-full text-xs"
                        />
                      ))}
                    </div>
                  )}
                </div>

                {isOpenAssignment && (
                  <Alert tone="info" title="Penugasan terbuka">
                    Developer atau QA yang cocok dengan area ini dapat mengambilnya dari Tugas Saya.
                    {isPlanner && ' Pilih assignee lalu simpan untuk menugaskan langsung.'}
                  </Alert>
                )}

                {canMutate && isPlanner && (
                  <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                    {canPlan && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setIsDeleteConfirmationOpen(true)}
                        disabled={isSavingMeta || isDeletingSubtask}
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      >
                        Hapus Subtask
                      </Button>
                    )}
                    <div className="flex flex-col-reverse gap-2 sm:flex-row">
                      {canRelease && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleRelease()}
                          isLoading={isReleasing}
                          disabled={isSavingMeta}
                          leftIcon={<Undo2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Lepas ke antrean terbuka
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={handleSaveMeta}
                        isLoading={isSavingMeta}
                        disabled={isReleasing || Boolean(featureRangeIssueMessage)}
                      >
                        Simpan Detail
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </AccordionContent>

      <Modal
        isOpen={canPlan && isDeleteConfirmationOpen}
        onClose={() => {
          if (!isDeletingSubtask) setIsDeleteConfirmationOpen(false);
        }}
        title="Hapus Subtask?"
        description="Tindakan ini menghapus subtask dari tampilan Feature aktif."
        size="sm"
      >
        <div className="space-y-4">
          <Alert tone="warning" title="Subtask ini akan dihapus secara soft delete">
            Riwayat aktivitas dan diskusi tetap tersimpan. Tautan Requirement/dokumen dan lampiran
            yang dapat dihapus harus dibersihkan terlebih dahulu; evidence QA, Bug, QA Sign-off, dan
            Keputusan Rilis yang tidak dapat diubah akan memblokir penghapusan.
          </Alert>
          <p className="text-xs leading-5 text-stone-600 dark:text-stone-300">
            Hapus{' '}
            <span className="font-bold text-stone-900 dark:text-stone-100">{subtask.title}</span>?
          </p>
          <div className="flex flex-col-reverse gap-2 border-t border-stone-100 pt-3 dark:border-stone-800 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteConfirmationOpen(false)}
              disabled={isDeletingSubtask}
            >
              Pertahankan Subtask
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => void handleDeleteSubtask()}
              isLoading={isDeletingSubtask}
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            >
              Hapus Subtask
            </Button>
          </div>
        </div>
      </Modal>
    </AccordionItem>
  );
};
