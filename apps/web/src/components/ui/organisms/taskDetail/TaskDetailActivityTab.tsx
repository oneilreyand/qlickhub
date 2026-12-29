import React from 'react';
import {
  CheckCircle2,
  FileText,
  Clock,
  AlertCircle,
  User,
  Folder,
  Calendar,
  ListTodo,
  MessageSquare,
  History,
  Paperclip,
  Trash2,
} from 'lucide-react';
import type { TaskActivity } from '@qlick/contracts';

import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';
import { Alert } from '../../atoms/Alert';
import { TaskStatusBadge, type TaskStatusInput } from '../../molecules/TaskStatusBadge';

export const EMPTY_ACTIVITY_ILLUSTRATION_URL =
  'https://res.cloudinary.com/dxgnzhn8l/image/upload/v1787024043/ChatGPT_Image_Aug_18_2026_10_33_31_AM.png';

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;

  return date.toLocaleDateString('id-ID', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getActivityIcon(action: string) {
  if (action === 'requirements_bulk_deleted')
    return <Trash2 className="h-3.5 w-3.5 text-rose-500" />;
  if (action === 'qa.sign_off.created')
    return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
  if (action === 'release.decision.created')
    return <FileText className="h-3.5 w-3.5 text-stone-700 dark:text-[#B1E743]" />;
  if (action.includes('completed'))
    return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
  if (action.includes('status'))
    return <Clock className="h-3.5 w-3.5 text-stone-700 dark:text-[#B1E743]" />;
  if (action.includes('priority')) return <AlertCircle className="h-3.5 w-3.5 text-amber-500" />;
  if (action.includes('assignee') || /^task\.(claimed|released|reassigned)$/.test(action))
    return <User className="h-3.5 w-3.5 text-blue-500" />;
  if (action.includes('date') || action.includes('schedule'))
    return <Calendar className="h-3.5 w-3.5 text-purple-500" />;
  if (action.includes('moved') || action.includes('folder'))
    return <Folder className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />;
  if (action.includes('subtask'))
    return <ListTodo className="h-3.5 w-3.5 text-stone-700 dark:text-[#B1E743]" />;
  if (action.includes('requirement') || action.includes('brief') || action.includes('spec'))
    return <FileText className="h-3.5 w-3.5 text-emerald-500" />;
  if (action.includes('comment')) return <MessageSquare className="h-3.5 w-3.5 text-blue-500" />;
  if (action.includes('attachment')) {
    return action.includes('deleted') ? (
      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
    ) : (
      <Paperclip className="h-3.5 w-3.5 text-stone-700 dark:text-[#B1E743]" />
    );
  }
  if (action === 'deleted') return <Trash2 className="h-3.5 w-3.5 text-rose-500" />;
  return <History className="h-3.5 w-3.5 text-stone-400" />;
}

interface ActivityChangeValue {
  old?: string | null;
  new?: string | null;
}

interface ActivityStatusChangeValue {
  old?: TaskStatusInput | null;
  new?: TaskStatusInput | null;
}

interface ActivityMetadata {
  changes?: Record<string, ActivityChangeValue | undefined> & {
    status?: ActivityStatusChangeValue;
  };
  decision?: string;
  isOverride?: boolean;
  oldStatus?: TaskStatusInput;
  previousStatus?: TaskStatusInput;
  newStatus?: TaskStatusInput;
  status?: TaskStatusInput;
  reviewNotes?: string;
  roleMismatchOverride?: boolean;
  assigneeRole?: string;
  oldPriority?: string;
  previousPriority?: string;
  newPriority?: string;
  priority?: string;
  newAssigneeName?: string;
  assigneeName?: string;
  oldDueDate?: string;
  newDueDate?: string;
  dueDate?: string;
  title?: string;
  deliveryArea?: string;
  targetFolderName?: string;
  newFolderName?: string;
  affectedCount?: number;
  code?: string;
  version?: number | string;
  fileName?: string;
  recordType?: string;
}

function renderHumanActivityDescription(act: TaskActivity) {
  const meta = (act.metadataJson || {}) as ActivityMetadata;
  const action = act.action;
  const changes = meta.changes || {};

  if (action === 'qa.sign_off.created') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        mencatat persetujuan QA sebagai{' '}
        <span
          className={
            meta.decision === 'approved'
              ? 'font-semibold text-emerald-600 dark:text-emerald-400'
              : 'font-semibold text-rose-600 dark:text-rose-400'
          }
        >
          {meta.decision === 'approved' ? 'Disetujui' : 'Ditolak'}
        </span>
      </span>
    );
  }

  if (action === 'release.decision.created') {
    return (
      <span className="inline-flex flex-wrap items-center gap-1 text-stone-700 dark:text-stone-300">
        <span>mencatat Keputusan Rilis sebagai</span>
        <span
          className={
            meta.decision === 'approved'
              ? 'font-semibold text-emerald-600 dark:text-emerald-400'
              : 'font-semibold text-rose-600 dark:text-rose-400'
          }
        >
          {meta.decision === 'approved' ? 'Disetujui' : 'Ditolak'}
        </span>
        {meta.isOverride && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            Override QA
          </span>
        )}
      </span>
    );
  }

  // ADR-038 (P5g-2): open assignment audit rows.
  if (action === 'task.claimed') {
    return (
      <span className="text-stone-700 dark:text-stone-300">mengambil Subtask terbuka ini</span>
    );
  }
  if (action === 'task.released') {
    return (
      <span className="text-stone-700 dark:text-stone-300">melepas Subtask ke antrean terbuka</span>
    );
  }
  if (action === 'task.reassigned') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        mengalihkan penanggung jawab Subtask
      </span>
    );
  }

  // Status changes (task or subtask)
  if (
    action.includes('status_updated') ||
    action.includes('status_changed') ||
    action === 'task.status' ||
    action === 'subtask.status' ||
    Boolean(changes.status)
  ) {
    const oldStatus = changes.status?.old ?? meta.oldStatus ?? meta.previousStatus;
    const newStatus = changes.status?.new ?? meta.newStatus ?? meta.status;

    return (
      <span className="inline-flex items-center gap-1.5 flex-wrap text-stone-700 dark:text-stone-300">
        <span>mengubah status</span>
        {oldStatus && (
          <>
            <span>dari</span>
            <TaskStatusBadge state={oldStatus} />
          </>
        )}
        {newStatus && (
          <>
            <span>menjadi</span>
            <TaskStatusBadge state={newStatus} />
          </>
        )}
        {meta.reviewNotes && (
          <span className="text-xs italic text-rose-600 dark:text-rose-400">
            (Catatan review: &ldquo;{meta.reviewNotes}&rdquo;)
          </span>
        )}
        {meta.roleMismatchOverride && (
          <span className="text-xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 font-semibold">
            Override Peran ({meta.assigneeRole})
          </span>
        )}
      </span>
    );
  }

  // Priority changes
  if (
    action.includes('priority_updated') ||
    action.includes('priority_changed') ||
    action === 'task.priority' ||
    action === 'subtask.priority' ||
    Boolean(changes.priority)
  ) {
    const oldP = changes.priority?.old ?? meta.oldPriority ?? meta.previousPriority;
    const newP = changes.priority?.new ?? meta.newPriority ?? meta.priority;

    return (
      <span className="inline-flex items-center gap-1.5 flex-wrap text-stone-700 dark:text-stone-300">
        <span>mengubah prioritas</span>
        {oldP && (
          <>
            <span>dari</span>
            <span className="font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">
              {oldP}
            </span>
          </>
        )}
        {newP && (
          <>
            <span>menjadi</span>
            <span className="font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {newP}
            </span>
          </>
        )}
      </span>
    );
  }

  // Assignee changes
  if (
    action.includes('assignee_updated') ||
    action.includes('assignee_changed') ||
    Boolean(changes.assigneeId)
  ) {
    const newAssignee = meta.newAssigneeName || meta.assigneeName;
    if (
      changes.assigneeId?.new === null ||
      (!newAssignee && changes.assigneeId && !changes.assigneeId.new)
    ) {
      return (
        <span className="text-stone-700 dark:text-stone-300">menghapus penugasan Task ini</span>
      );
    }
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menugaskan Task kepada{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">
          {newAssignee || 'anggota tim'}
        </span>
      </span>
    );
  }

  // Due date changes
  if (
    action.includes('dueDate_updated') ||
    action.includes('dates_changed') ||
    action.includes('date_updated') ||
    Boolean(changes.dueDate) ||
    Boolean(changes.startDate)
  ) {
    const oldDue = changes.dueDate?.old ?? meta.oldDueDate;
    const newDue = changes.dueDate?.new ?? meta.newDueDate ?? meta.dueDate;

    if (oldDue && newDue) {
      return (
        <span className="text-stone-700 dark:text-stone-300">
          mengubah tenggat dari{' '}
          <span className="font-semibold text-stone-900 dark:text-stone-100">{oldDue}</span> menjadi{' '}
          <span className="font-semibold text-stone-900 dark:text-stone-100">{newDue}</span>
        </span>
      );
    }
    if (newDue) {
      return (
        <span className="text-stone-700 dark:text-stone-300">
          menetapkan tenggat menjadi{' '}
          <span className="font-semibold text-stone-900 dark:text-stone-100">{newDue}</span>
        </span>
      );
    }
    return <span className="text-stone-700 dark:text-stone-300">memperbarui jadwal Task</span>;
  }

  // Title changes
  if (action.includes('title_updated') || Boolean(changes.title)) {
    const newTitle = changes.title?.new ?? meta.title;
    return (
      <span className="text-stone-700 dark:text-stone-300">
        mengganti judul menjadi{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">"{newTitle}"</span>
      </span>
    );
  }

  // Description changes
  if (action.includes('description_updated') || Boolean(changes.description)) {
    return <span className="text-stone-700 dark:text-stone-300">memperbarui deskripsi Task</span>;
  }

  // Generic multiple updates
  if (action === 'task.updated' || action === 'subtask.updated' || action === 'updated') {
    const changedFields = Object.keys(changes);
    if (changedFields.length > 0) {
      return (
        <span className="text-stone-700 dark:text-stone-300">
          memperbarui {changedFields.join(', ')}
        </span>
      );
    }
    return <span className="text-stone-700 dark:text-stone-300">memperbarui detail Task</span>;
  }

  // Task created
  if (action === 'task.created' || action === 'created') {
    return <span className="text-stone-700 dark:text-stone-300">membuat Task ini</span>;
  }

  // Subtask created
  if (action === 'subtask.created' || action === 'subtask_created') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        membuat Subtask{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">
          "{meta.title || act.taskTitle || 'Subtask'}"
        </span>
        {meta.deliveryArea && (
          <span className="ml-1 px-1.5 py-0.5 rounded bg-[#B1E743]/20 dark:bg-[#B1E743]/20 text-[#141413] dark:text-[#B1E743] text-xs font-bold uppercase">
            {meta.deliveryArea}
          </span>
        )}
      </span>
    );
  }

  // Task / Subtask completed
  if (action.includes('completed')) {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menandai sebagai{' '}
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">Selesai</span>
      </span>
    );
  }

  // Task reopened
  if (action.includes('reopened')) {
    return <span className="text-stone-700 dark:text-stone-300">membuka kembali Task ini</span>;
  }

  // Task / Subtask moved
  if (action.includes('moved')) {
    const folderName = meta.targetFolderName || meta.newFolderName || 'folder lain';
    return (
      <span className="text-stone-700 dark:text-stone-300">
        memindahkan ke folder{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">{folderName}</span>
      </span>
    );
  }

  // Requirement linked/unlinked
  if (action === 'requirements_bulk_deleted') {
    const affectedCount = Number(meta.affectedCount) || 0;
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menghapus permanen{' '}
        <span className="font-semibold text-rose-600 dark:text-rose-400">
          {affectedCount} Requirement yang keliru
        </span>
      </span>
    );
  }

  if (action === 'requirement.linked' || action === 'requirement_linked') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menautkan Requirement{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">
          [{meta.code || 'REQ'}] {meta.title || ''}
        </span>
      </span>
    );
  }
  if (action === 'requirement.unlinked' || action === 'requirement_unlinked') {
    return <span className="text-stone-700 dark:text-stone-300">melepas tautan Requirement</span>;
  }

  if (action === 'acceptance_criterion_created') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menambahkan Kriteria Penerimaan{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">
          {meta.code || 'AC'}
        </span>
      </span>
    );
  }
  if (action === 'acceptance_criterion_updated') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        memperbarui Kriteria Penerimaan{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">
          {meta.code || 'AC'}
        </span>
        {meta.status ? ` (${meta.status})` : ''}
      </span>
    );
  }

  // Specification Brief
  if (action.includes('brief')) {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        memperbarui Ringkasan Produk {meta.version ? `ke versi v${meta.version}` : ''}
      </span>
    );
  }

  // Comments
  if (action === 'attachment_deleted') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menghapus lampiran{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">
          {meta.fileName || 'berkas'}
        </span>
      </span>
    );
  }

  if (action === 'attachment_created') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menambahkan lampiran{' '}
        <span className="font-semibold text-stone-900 dark:text-stone-100">
          {meta.fileName || 'berkas'}
        </span>
      </span>
    );
  }

  if (action === 'deleted') {
    return (
      <span className="text-stone-700 dark:text-stone-300">
        menghapus {meta.recordType === 'subtask' ? 'sebuah Subtask' : 'Task ini'} dari tampilan
        aktif
      </span>
    );
  }

  if (action === 'comment.deleted') {
    return <span className="text-stone-700 dark:text-stone-300">menghapus pesan diskusi</span>;
  }

  if (action.includes('comment')) {
    return (
      <span className="text-stone-700 dark:text-stone-300">mengirim komentar dalam diskusi</span>
    );
  }

  return (
    <span className="text-stone-700 dark:text-stone-300">
      mencatat {action.replace(/\./g, ' ')}
    </span>
  );
}

export interface TaskDetailActivityTabProps {
  activities: TaskActivity[];
  activityTotal: number;
  activityPage: number;
  isLoadingActivity: boolean;
  activityError: string | null;
  onLoadActivity: (page?: number, append?: boolean) => void;
  pageSize?: number;
}

export const TaskDetailActivityTab: React.FC<TaskDetailActivityTabProps> = ({
  activities,
  activityTotal,
  activityPage,
  isLoadingActivity,
  activityError,
  onLoadActivity,
  pageSize = 50,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-stone-900 dark:text-stone-100">
            Aktivitas &amp; Jejak Audit
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Riwayat kronologis seluruh perubahan pada Task dan Subtask-nya.
          </p>
        </div>
        <span className="text-xs font-semibold text-stone-400">{activityTotal} aktivitas</span>
      </div>

      {isLoadingActivity ? (
        <div className="space-y-2 py-2">
          <Skeleton variant="text" className="h-14 w-full rounded-xl" />
          <Skeleton variant="text" className="h-14 w-full rounded-xl" />
        </div>
      ) : activityError ? (
        <Alert tone="error" title="Jejak audit tidak tersedia">
          <div className="flex items-center justify-between gap-3">
            <span>{activityError}</span>
            <Button variant="outline" size="sm" onClick={() => onLoadActivity()}>
              Coba lagi
            </Button>
          </div>
        </Alert>
      ) : activities.length === 0 ? (
        <div className="py-10 sm:py-12 px-4 text-center border border-dashed border-stone-200 dark:border-stone-800 rounded-2xl bg-stone-50/50 dark:bg-stone-900/30 space-y-4 animate-fadeIn">
          <div className="flex justify-center">
            <img
              src={EMPTY_ACTIVITY_ILLUSTRATION_URL}
              alt="Belum ada aktivitas"
              className="dark:hidden w-full max-w-[260px] sm:max-w-[320px] md:max-w-[380px] h-auto max-h-60 sm:max-h-72 object-contain mx-auto transition-transform duration-300 hover:scale-[1.03] drop-shadow-xs"
              loading="lazy"
            />
            <div className="hidden dark:flex items-center justify-center py-2">
              <div className="relative grid h-16 w-16 place-items-center rounded-2xl bg-stone-900 border border-stone-800 shadow-inner">
                <div className="absolute inset-0 rounded-2xl bg-[#B1E743]/10 blur-lg pointer-events-none" />
                <History className="h-7 w-7 text-[#B1E743]" />
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-200 font-bold">
              Belum ada aktivitas
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
              Perubahan status, penugasan, dan edit akan muncul di sini.
            </p>
          </div>
        </div>
      ) : (
        <div className="relative pl-3 space-y-3 before:absolute before:left-6 before:top-3 before:bottom-3 before:w-0.5 before:bg-stone-200 dark:before:bg-stone-800">
          {activities.map((act) => (
            <div key={act.id} className="relative flex items-start gap-3 pl-0 group">
              {/* Avatar / Icon circle */}
              <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shadow-xs z-10">
                {getActivityIcon(act.action)}
              </div>

              {/* Card Content */}
              <div className="min-w-0 flex-1 rounded-xl border border-stone-200/80 bg-white/80 p-3 shadow-xs dark:border-stone-800 dark:bg-stone-900/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      {act.actorName || 'Team member'}
                    </span>
                    {renderHumanActivityDescription(act)}
                  </div>
                  <span
                    className="text-xs font-medium text-stone-400 dark:text-stone-500 shrink-0"
                    title={new Date(act.createdAt).toLocaleString('id-ID')}
                  >
                    {formatRelativeTime(act.createdAt)}
                  </span>
                </div>

                {act.isSubtask && act.taskTitle && (
                  <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 px-2 py-0.5 rounded-md">
                    <ListTodo className="h-3.5 w-3.5" />
                    <span>Subtask: {act.taskTitle}</span>
                    {act.deliveryArea && (
                      <span className="uppercase text-xs font-bold px-1.5 py-0.2 bg-amber-200/60 dark:bg-amber-900/60 rounded">
                        {act.deliveryArea}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {!activityError && activityTotal > activities.length && (
        <div className="flex flex-col items-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            isLoading={isLoadingActivity}
            onClick={() => onLoadActivity(activityPage + 1, true)}
          >
            Load older activities ({activityTotal - activities.length} remaining)
          </Button>
        </div>
      )}
      {!activityError && activityTotal > pageSize && activities.length === activityTotal && (
        <p className="text-center text-xs text-stone-400 pt-1">
          All {activityTotal} activity events loaded.
        </p>
      )}
    </div>
  );
};
