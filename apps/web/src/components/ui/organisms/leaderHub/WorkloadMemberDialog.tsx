import React from 'react';
import {
  TASK_EFFORT_LABEL,
  type LeaderQueueItem,
  type LeaderWorkload,
  type LeaderWorkloadMember,
  type TaskStatus,
} from '@qlick/contracts';
import { queueItemText, shortDate } from '../../../../features/leader/workloadText';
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

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section aria-label={title}>
    <h3 className="text-sm font-bold text-stone-900 dark:text-white">{title}</h3>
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
      <ul className="divide-y divide-stone-100 dark:divide-stone-800">
        {items.map((item) => {
          const open = item.kind === 'bug' || item.kind === 'retest' ? onOpenBug : onOpenSubtask;
          return (
            <li key={`${item.kind}:${item.id}`} className="py-3">
              <Title text={item.title} onOpen={open && (() => open(item.id))} />
              <p className={MUTED}>
                {[item.featureTitle, item.workspaceName].filter(Boolean).join(' · ')}
              </p>
              <p className="mt-0.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                {queueItemText(item)}
              </p>
            </li>
          );
        })}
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
      size="lg"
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
          <Section title={`Subtask (${member.subtasks.length})`}>
            {member.subtasks.length === 0 ? (
              <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                Tidak ada Subtask terjadwal atau lewat tenggat di rentang ini.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {member.subtasks.map((subtask) => (
                  <li
                    key={subtask.id}
                    className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1">
                      <Title
                        text={subtask.title}
                        onOpen={onOpenSubtask && (() => onOpenSubtask(subtask.id))}
                      />
                      <p className={MUTED}>
                        {subtask.featureTitle} · {subtask.workspaceName}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
                      <span className="tabular-nums">
                        {shortDate(subtask.startDate)} – {shortDate(subtask.dueDate)}
                      </span>
                      {subtask.isOverdue && (
                        <span className="rounded-md bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                          Lewat tenggat
                        </span>
                      )}
                      <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-semibold dark:bg-stone-800">
                        {subtask.effort ? TASK_EFFORT_LABEL[subtask.effort] : 'Tanpa effort'}
                      </span>
                      <TaskStatusBadge state={subtask.status as TaskStatus} size="sm" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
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
