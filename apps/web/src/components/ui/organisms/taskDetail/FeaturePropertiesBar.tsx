import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, Folder, Flame, User } from 'lucide-react';
import type {
  FolderTreeNode,
  Task,
  TaskPriority,
  TaskStatus,
  UpdateTaskInput,
} from '@qlick/contracts';
import { getTaskScheduleValidationIssue } from '@qlick/contracts';
import { useDismissableLayer } from '../../../../hooks/useDismissableLayer';
import type { WorkspaceMemberItem } from '../../../../lib/api/workspaceService';
import type { ReleaseReadinessViewState } from '../../../../lib/hooks/useReleaseReadinessMap';
import { getIndonesianTaskScheduleMessage } from '../../../../lib/i18n/indonesianCopy';
import { formatDateRange, getFolderPath } from '../../../../lib/utils/featureDisplay';
import { isReleaseRelevantStage } from '../../../../lib/utils/featureStages';
import { Alert } from '../../atoms/Alert';
import { Button } from '../../atoms/Button';
import { ReleaseReadinessSignal } from '../../molecules/ReleaseReadinessSignal';
import { TaskStatusBadge } from '../../molecules/TaskStatusBadge';

export interface FeaturePropertiesBarProps {
  task: Task;
  folders: FolderTreeNode[];
  members: WorkspaceMemberItem[];
  canPlan: boolean;
  releaseReadinessState?: ReleaseReadinessViewState;
  isSaving?: boolean;
  error?: string | null;
  onClearError?: () => void;
  onUpdateProperties: (patch: UpdateTaskInput) => Promise<void>;
  onOpenRelease?: () => void;
}

const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: 'todo', label: 'Belum Dikerjakan' },
  { value: 'in_progress', label: 'Sedang Dikerjakan' },
  { value: 'in_review', label: 'Dalam Review' },
  { value: 'done', label: 'Selesai' },
  { value: 'canceled', label: 'Dibatalkan' },
];

const PRIORITY_OPTIONS: Array<{ value: TaskPriority; label: string; pillClass: string }> = [
  {
    value: 'urgent',
    label: 'Mendesak',
    pillClass:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200',
  },
  {
    value: 'high',
    label: 'Tinggi',
    pillClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200',
  },
  {
    value: 'medium',
    label: 'Sedang',
    pillClass:
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200',
  },
  {
    value: 'low',
    label: 'Rendah',
    pillClass:
      'border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
  },
];

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: 'bg-stone-400 dark:bg-stone-500',
  in_progress: 'bg-sky-500',
  in_review: 'bg-amber-500',
  changes_requested: 'bg-rose-500',
  done: 'bg-emerald-500',
  canceled: 'bg-stone-400',
};

interface FlattenedFolder {
  id: string;
  name: string;
  depth: number;
}

function flattenFolders(items: FolderTreeNode[], depth = 0): FlattenedFolder[] {
  return items.flatMap((item) => [
    { id: item.id, name: item.name, depth },
    ...(item.children ? flattenFolders(item.children, depth + 1) : []),
  ]);
}

const pillShellClass =
  'relative inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border border-stone-200/90 bg-white px-3 py-1 text-xs font-semibold text-stone-800 transition-colors hover:border-stone-300 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-200 dark:hover:border-stone-600';

/**
 * ClickUp-style inline properties strip for root Features (`FLOW-002`, `DOMAIN-005`).
 * Planners can edit Status, Priority, Schedule, and Folder inline; non-planners see read-only chips.
 */
export const FeaturePropertiesBar: React.FC<FeaturePropertiesBarProps> = ({
  task,
  folders,
  members,
  canPlan,
  releaseReadinessState,
  isSaving = false,
  error = null,
  onClearError,
  onUpdateProperties,
  onOpenRelease,
}) => {
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(task.startDate || '');
  const [draftDue, setDraftDue] = useState(task.dueDate || '');
  const [localError, setLocalError] = useState<string | null>(null);
  const scheduleContainerRef = useRef<HTMLDivElement>(null);
  const startInputId = useId();
  const dueInputId = useId();

  useEffect(() => {
    setDraftStart(task.startDate || '');
    setDraftDue(task.dueDate || '');
    setLocalError(null);
  }, [task.id, task.startDate, task.dueDate]);

  useDismissableLayer(scheduleContainerRef, isScheduleOpen, () => setIsScheduleOpen(false));

  const flatFolders = useMemo(() => flattenFolders(folders), [folders]);
  const folderPath = useMemo(() => getFolderPath(folders, task.folderId), [folders, task.folderId]);
  const folderLabel = folderPath[folderPath.length - 1] ?? 'Tanpa Folder';

  const picName = useMemo(() => {
    const picId = task.assigneeId || task.reporterId;
    return members.find((member) => member.userId === picId)?.user?.name ?? null;
  }, [members, task.assigneeId, task.reporterId]);

  const priorityMeta =
    PRIORITY_OPTIONS.find((item) => item.value === task.priority) ?? PRIORITY_OPTIONS[2];
  const scheduleText = formatDateRange(task.startDate, task.dueDate) || 'Atur jadwal';
  const scheduleIssue = getTaskScheduleValidationIssue(draftStart, draftDue);
  const scheduleIssueMessage = getIndonesianTaskScheduleMessage(scheduleIssue);
  const showReadiness = isReleaseRelevantStage(task) && Boolean(releaseReadinessState);

  const handleApplySchedule = async () => {
    if (scheduleIssue) {
      setLocalError(scheduleIssueMessage || 'Jadwal Feature belum valid.');
      return;
    }
    setLocalError(null);
    try {
      await onUpdateProperties({
        startDate: draftStart || null,
        dueDate: draftDue || null,
      });
      setIsScheduleOpen(false);
    } catch {
      // Error surfaced via parent `error` prop; keep popover open so draft is preserved.
    }
  };

  const handleClearSchedule = async () => {
    setDraftStart('');
    setDraftDue('');
    setLocalError(null);
    try {
      await onUpdateProperties({ startDate: null, dueDate: null });
      setIsScheduleOpen(false);
    } catch {
      // Preserved by parent error banner.
    }
  };

  const displayError = localError || error;

  return (
    <div className="space-y-2" data-testid="feature-properties-bar">
      <div className="flex flex-wrap items-center gap-2">
        {/* Status */}
        {canPlan ? (
          <div className={pillShellClass}>
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[task.status] ?? 'bg-stone-400'}`}
            />
            <select
              aria-label="Ubah status Feature"
              value={task.status}
              disabled={isSaving}
              onChange={(event) =>
                void onUpdateProperties({ status: event.target.value as TaskStatus })
              }
              className="cursor-pointer appearance-none bg-transparent pr-4 text-xs font-semibold text-stone-800 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:text-stone-200"
            >
              {STATUS_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  className="bg-white text-stone-900 dark:bg-stone-900 dark:text-stone-100"
                >
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-stone-400"
            />
          </div>
        ) : (
          <TaskStatusBadge state={task.status} size="md" />
        )}

        {/* Priority */}
        {canPlan ? (
          <div
            className={`relative inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors ${priorityMeta.pillClass}`}
          >
            <Flame aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <select
              aria-label="Ubah prioritas Feature"
              value={task.priority}
              disabled={isSaving}
              onChange={(event) =>
                void onUpdateProperties({ priority: event.target.value as TaskPriority })
              }
              className="cursor-pointer appearance-none bg-transparent pr-4 text-xs font-bold focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {PRIORITY_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  className="bg-white text-stone-900 dark:bg-stone-900 dark:text-stone-100"
                >
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 opacity-70"
            />
          </div>
        ) : (
          <span
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${priorityMeta.pillClass}`}
          >
            <Flame aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {priorityMeta.label}
          </span>
        )}

        {/* Schedule */}
        {canPlan ? (
          <div ref={scheduleContainerRef} className="relative">
            <button
              type="button"
              disabled={isSaving}
              aria-expanded={isScheduleOpen}
              aria-label="Ubah jadwal Feature"
              onClick={() => {
                onClearError?.();
                setIsScheduleOpen((open) => !open);
              }}
              className={`${pillShellClass} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <Calendar
                aria-hidden="true"
                className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400"
              />
              <span>{scheduleText}</span>
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 text-stone-400" />
            </button>

            {isScheduleOpen && (
              <div
                role="dialog"
                aria-label="Atur jadwal Feature"
                className="absolute left-0 top-full z-30 mt-2 w-72 rounded-2xl border border-stone-200 bg-white p-4 shadow-xl dark:border-stone-700 dark:bg-[#1C1A19]"
              >
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={startInputId}
                      className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                    >
                      Tanggal mulai
                    </label>
                    <input
                      id={startInputId}
                      type="date"
                      value={draftStart}
                      onChange={(event) => {
                        setDraftStart(event.target.value);
                        setLocalError(null);
                      }}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#7CB518] focus:outline-none dark:border-stone-700 dark:bg-[#141413] dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={dueInputId}
                      className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                    >
                      Tenggat
                    </label>
                    <input
                      id={dueInputId}
                      type="date"
                      value={draftDue}
                      onChange={(event) => {
                        setDraftDue(event.target.value);
                        setLocalError(null);
                      }}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#7CB518] focus:outline-none dark:border-stone-700 dark:bg-[#141413] dark:text-stone-100"
                    />
                  </div>
                  {displayError && <Alert tone="error">{displayError}</Alert>}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isSaving}
                      onClick={() => void handleClearSchedule()}
                    >
                      Kosongkan
                    </Button>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSaving}
                        onClick={() => setIsScheduleOpen(false)}
                      >
                        Batal
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        isLoading={isSaving}
                        onClick={() => void handleApplySchedule()}
                      >
                        Simpan
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <span className={pillShellClass}>
            <Calendar
              aria-hidden="true"
              className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400"
            />
            <span>{formatDateRange(task.startDate, task.dueDate) || 'Belum dijadwalkan'}</span>
          </span>
        )}

        {/* Folder */}
        {canPlan ? (
          <div className={pillShellClass}>
            <Folder aria-hidden="true" className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />
            <select
              aria-label="Ubah folder Feature"
              value={task.folderId || ''}
              disabled={isSaving}
              onChange={(event) =>
                void onUpdateProperties({ folderId: event.target.value || null })
              }
              className="max-w-[160px] cursor-pointer appearance-none truncate bg-transparent pr-4 text-xs font-semibold text-stone-800 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:text-stone-200"
            >
              <option
                value=""
                className="bg-white text-stone-900 dark:bg-stone-900 dark:text-stone-100"
              >
                Tanpa Folder
              </option>
              {flatFolders.map((folder) => (
                <option
                  key={folder.id}
                  value={folder.id}
                  className="bg-white text-stone-900 dark:bg-stone-900 dark:text-stone-100"
                >
                  {'\u00A0'.repeat(folder.depth * 2)}
                  {folder.name}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-stone-400"
            />
          </div>
        ) : (
          <span className={pillShellClass}>
            <Folder aria-hidden="true" className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />
            <span>{folderLabel}</span>
          </span>
        )}

        {/* PIC */}
        {picName && (
          <span className={pillShellClass}>
            <User aria-hidden="true" className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />
            <span>PIC {picName}</span>
          </span>
        )}

        {/* Release Readiness Pill */}
        {showReadiness &&
          (onOpenRelease ? (
            <button
              type="button"
              onClick={onOpenRelease}
              aria-label="Lihat kesiapan rilis di panel kanan"
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518]"
            >
              <ReleaseReadinessSignal state={releaseReadinessState} />
            </button>
          ) : (
            <ReleaseReadinessSignal state={releaseReadinessState} />
          ))}
      </div>

      {!isScheduleOpen && displayError && <Alert tone="error">{displayError}</Alert>}
    </div>
  );
};
