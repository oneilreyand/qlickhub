import React from 'react';
import {
  TASK_EFFORT_LABEL,
  type LeaderQueueItem,
  type LeaderWorkload,
  type LeaderWorkloadMember,
  type LeaderWorkloadSubtask,
  type TaskStatus,
} from '@qlick/contracts';
import { dateRange, queueItemText, shortDate } from '../../../../features/leader/workloadText';
import { Modal } from '../../molecules/Modal';
import { TaskStatusBadge } from '../../molecules/TaskStatusBadge';
import { LoadStatusChip } from './LoadStatusChip';

/**
 * "Lihat kerjaan" of one person: the rows behind the counts (ROLE-WORKLOAD AC-2.2) and the
 * Subtasks in the range (LEADER-PIPELINE-HUB AC-8.1), only from Workspaces the leader leads.
 */
export interface WorkloadMemberDialogProps {
  member: LeaderWorkloadMember | null;
  weeks: LeaderWorkload['weeks'];
  onClose: () => void;
  onOpenSubtask?: (subtaskId: string) => void;
  onOpenBug?: (bugId: string) => void;
}

const MUTED = 'text-xs text-stone-500 dark:text-stone-400';

const LIST =
  'divide-y divide-stone-200 border-t border-stone-200 dark:divide-stone-800 dark:border-stone-800';
/** Subtask, Jadwal, Effort, Status: the same tracks for the header and every row. */
const COLUMNS = 'sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_5rem_9.5rem] sm:gap-x-3';

const Title: React.FC<{ text: string; onOpen?: () => void }> = ({ text, onOpen }) =>
  onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className="cursor-pointer text-left text-sm font-semibold break-words text-stone-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white"
    >
      {text}
    </button>
  ) : (
    <span className="text-sm font-semibold break-words text-stone-900 dark:text-white">{text}</span>
  );

const Section: React.FC<{ title: string; isLate?: boolean; children: React.ReactNode }> = ({
  title,
  isLate = false,
  children,
}) => (
  <section aria-label={title}>
    <h3
      className={`mb-2 text-sm font-bold ${
        isLate ? 'text-rose-700 dark:text-rose-300' : 'text-stone-900 dark:text-white'
      }`}
    >
      {title}
    </h3>
    {children}
  </section>
);

const QueueSection: React.FC<{
  title: string;
  items: LeaderQueueItem[];
  onOpenSubtask?: (subtaskId: string) => void;
  onOpenBug?: (bugId: string) => void;
}> = ({ title, items, onOpenSubtask, onOpenBug }) =>
  items.length === 0 ? null : (
    <Section title={`${title} (${items.length})`}>
      <ul className={LIST}>
        {items.map((item) => {
          const open = item.kind === 'bug' || item.kind === 'retest' ? onOpenBug : onOpenSubtask;
          return (
            <li key={`${item.kind}:${item.id}`} className="gap-4 py-3 sm:flex sm:justify-between">
              <div className="min-w-0">
                <Title text={item.title} onOpen={open && (() => open(item.id))} />
                <p className={MUTED}>
                  {[item.featureTitle, item.workspaceName].filter(Boolean).join(' · ')}
                </p>
              </div>
              <p className="mt-1 shrink-0 text-xs font-medium text-stone-700 dark:text-stone-300">
                {queueItemText(item)}
              </p>
            </li>
          );
        })}
      </ul>
    </Section>
  );

/** Aligned columns from `sm`; on a phone the title comes first and the rest goes below it. */
const SubtaskSection: React.FC<{
  title: string;
  isLate?: boolean;
  items: LeaderWorkloadSubtask[];
  onOpen?: (subtaskId: string) => void;
}> = ({ title, isLate, items, onOpen }) =>
  items.length === 0 ? null : (
    <Section title={`${title} (${items.length})`} isLate={isLate}>
      <div aria-hidden="true" className={`hidden pb-2 font-semibold ${MUTED} ${COLUMNS}`}>
        <span>Subtask</span>
        <span>Jadwal</span>
        <span>Effort</span>
        <span>Status</span>
      </div>
      <ul className={LIST}>
        {items.map((subtask) => (
          <li key={subtask.id} className={`py-3 ${COLUMNS}`}>
            <div className="min-w-0">
              <Title text={subtask.title} onOpen={onOpen && (() => onOpen(subtask.id))} />
              <p className={MUTED}>
                {subtask.featureTitle} · {subtask.workspaceName}
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-700 sm:mt-0 sm:contents dark:text-stone-300">
              <span className="tabular-nums sm:pt-0.5">
                {dateRange(subtask.startDate, subtask.dueDate)}
              </span>
              <span className="sm:pt-0.5">
                <span className="sm:sr-only">Effort: </span>
                {subtask.effort ? TASK_EFFORT_LABEL[subtask.effort] : 'Belum diisi'}
              </span>
              <span className="max-sm:ml-auto">
                <TaskStatusBadge state={subtask.status as TaskStatus} size="sm" />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );

export const WorkloadMemberDialog: React.FC<WorkloadMemberDialogProps> = ({
  member,
  weeks,
  onClose,
  onOpenSubtask,
  onOpenBug,
}) => {
  const isFix = (item: LeaderQueueItem) => item.kind === 'bug' || item.kind === 'returned';
  const hidden = member ? member.otherWorkspaceSubtaskCount + member.otherWorkspaceQueueCount : 0;
  return (
    <Modal
      isOpen={member !== null}
      onClose={onClose}
      title={member ? `Kerjaan ${member.name}` : 'Kerjaan'}
      description={
        weeks.length
          ? `${shortDate(weeks[0].from)} – ${shortDate(weeks[weeks.length - 1].to)}`
          : undefined
      }
      secondaryActionLabel="Tutup"
      size="2xl"
    >
      {member && (
        <div className="space-y-5">
          <p className="flex flex-wrap items-center gap-2 text-sm text-stone-700 dark:text-stone-300">
            <LoadStatusChip level={member.status.level} />
            {member.status.message}
          </p>
          <QueueSection
            title="Perbaikan"
            items={member.queue.filter(isFix)}
            onOpenSubtask={onOpenSubtask}
            onOpenBug={onOpenBug}
          />
          <QueueSection
            title="Antrean review dan retest"
            items={member.queue.filter((item) => !isFix(item))}
            onOpenSubtask={onOpenSubtask}
            onOpenBug={onOpenBug}
          />
          {member.subtasks.length === 0 ? (
            <Section title="Subtask (0)">
              <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                Tidak ada Subtask terjadwal atau lewat tenggat di rentang ini.
              </p>
            </Section>
          ) : (
            <>
              <SubtaskSection
                title="Subtask lewat tenggat"
                isLate
                items={member.subtasks.filter((subtask) => subtask.isOverdue)}
                onOpen={onOpenSubtask}
              />
              <SubtaskSection
                title="Subtask terjadwal"
                items={member.subtasks.filter((subtask) => !subtask.isOverdue)}
                onOpen={onOpenSubtask}
              />
            </>
          )}
          {hidden > 0 && (
            <p className={MUTED}>
              {hidden} kerjaan lain di workspace yang tidak ditampilkan di sini ikut dihitung, tanpa
              judulnya.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
};
