import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Flag,
  Gauge,
  History,
  Layers,
  Link2,
  ListChecks,
  MessageSquare,
  Paperclip,
  Tag,
  User,
} from 'lucide-react';
import type {
  ParentTaskDeliveryTrace,
  SubtaskAcceptanceCheck,
  Task,
  TaskActivity,
  TaskComment,
  TaskStatus,
  TaskTestCaseExecution,
} from '@qlick/contracts';
import { Avatar } from '../../atoms/Avatar';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Checkbox } from '../../atoms/Checkbox';
import { Input } from '../../atoms/Input';
import { Textarea } from '../../atoms/Textarea';
import { FormattedText } from '../../molecules/FormattedText';
import { ProgressBar } from '../../atoms/ProgressBar';
import { TaskDetailPageFrame } from '../taskDetail/TaskDetailPageFrame';
import {
  ClickUpPropertiesGrid,
  type ClickUpPropertyItem,
} from '../taskDetail/ClickUpPropertiesGrid';
import { ExpandableSpecSection } from '../taskDetail/ExpandableSpecSection';
import { SubtaskHeaderBar } from '../taskDetail/SubtaskHeaderBar';
import { TaskDetailActivityTab } from '../taskDetail/TaskDetailActivityTab';
import { DeveloperTestCasesSection } from './DeveloperTestCasesSection';
import { SubtaskCommentBox, type SubtaskCommentBoxProps } from '../../molecules/SubtaskCommentBox';
import { formatQaHandoffBody } from '../../../../lib/utils/qaHandoff';
import {
  formatDateRange,
  getAreaLabel,
  TASK_EFFORT_LABELS,
  TASK_PRIORITY_BADGE_VARIANT,
  TASK_PRIORITY_LABELS,
} from '../../../../lib/utils/featureDisplay';

const cardClass =
  'rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-[#1C1A19]';
const cardTitleClass = 'text-base font-bold text-stone-900 dark:text-stone-100';

const FLOW: Array<{ label: string; statuses: TaskStatus[] }> = [
  { label: 'Belum dikerjakan', statuses: ['todo'] },
  { label: 'Dikerjakan', statuses: ['in_progress', 'changes_requested'] },
  { label: 'Review QA', statuses: ['in_review'] },
  { label: 'Selesai', statuses: ['done'] },
];

const STATUS_BADGE_VARIANT: Record<
  TaskStatus,
  'neutral' | 'info' | 'review' | 'blocked' | 'passed'
> = {
  todo: 'neutral',
  in_progress: 'info',
  changes_requested: 'blocked',
  in_review: 'review',
  done: 'passed',
  canceled: 'neutral',
};

function countThreadComments(comments: TaskComment[]): number {
  let count = 0;
  const walk = (items: TaskComment[]) => {
    for (const item of items) {
      count += 1;
      if (item.replies?.length) walk(item.replies);
    }
  };
  walk(comments);
  return count;
}

export interface SubtaskWorkViewProps {
  subtask: Task;
  parentTask: Task | null;
  trace: ParentTaskDeliveryTrace | null;
  comments: TaskComment[];
  assigneeName?: string;
  /** Nama anggota dari id (peninjau QA pada catatan revisi). */
  resolveMemberName?: (userId: string) => string | undefined;
  /** Developer yang ditugaskan atau perencana boleh mengubah status. */
  canChangeStatus: boolean;
  /** Cek mandiri per kriteria (disimpan di server, P2c). */
  acceptanceChecks?: SubtaskAcceptanceCheck[];
  /** Hanya penanggung jawab subtask (atau Owner/Admin) yang boleh mencentang. */
  canCheckCriteria?: boolean;
  /** Alasan checkbox terkunci (mis. selama review QA); tampil di samping judul. */
  criteriaLockedReason?: string;
  onToggleCriterion?: (criterionId: string, checked: boolean) => void;
  isUpdatingStatus: boolean;
  onBack: () => void;
  onOpenFeature: () => void;
  onStart: () => void;
  /** `message` is an optional handoff note for QA, saved as a `ready_for_qa` comment (P4a). */
  onSendToQa: (message?: string) => void;
  onPostComment: SubtaskCommentBoxProps['onPostComment'];
  /** AUTH-008: hanya penulis yang boleh mengubah atau menghapus pesannya sendiri. */
  onUpdateComment?: SubtaskCommentBoxProps['onUpdateComment'];
  onDeleteComment?: SubtaskCommentBoxProps['onDeleteComment'];
  currentUserId?: string;
  members?: SubtaskCommentBoxProps['members'];
  /** E2E-SDLC-FLOW P7: Test Case QA (hanya baca); `undefined` menyembunyikan bagian ini. */
  testExecutions?: TaskTestCaseExecution[] | null;
  testExecutionsError?: string | null;
  /** Aktivitas subtask untuk rail kanan tab Aktivitas. */
  activities?: TaskActivity[];
  activityTotal?: number;
  activityPage?: number;
  activityPageSize?: number;
  isLoadingActivity?: boolean;
  activityError?: string | null;
  onLoadActivity?: (page?: number, append?: boolean) => void;
  /** Panel tambahan bergaya ClickUp (Relasi/Hambatan & Lampiran) di area kiri. */
  attachmentsSlot?: React.ReactNode;
  relationsSlot?: React.ReactNode;
}

/**
 * Halaman kerja subtask bergaya ClickUp (desain "Detail kerjaan · Developer"):
 * header hierarki + copy ID, properti 2-kolom dengan toggle lipat kosong, spesifikasi lipat,
 * cek mandiri "Selesai jika", Test Case QA read-only, lampiran/relasi lipat,
 * dan rail kanan bertab Komentar / Aktivitas.
 */
export const SubtaskWorkView: React.FC<SubtaskWorkViewProps> = ({
  subtask,
  parentTask,
  trace,
  comments,
  assigneeName,
  resolveMemberName,
  canChangeStatus,
  acceptanceChecks = [],
  canCheckCriteria = false,
  criteriaLockedReason,
  onToggleCriterion,
  isUpdatingStatus,
  onBack,
  onOpenFeature,
  onStart,
  onSendToQa,
  onPostComment,
  onUpdateComment,
  onDeleteComment,
  currentUserId,
  members = [],
  testExecutions,
  testExecutionsError = null,
  activities = [],
  activityTotal = 0,
  activityPage = 1,
  activityPageSize = 50,
  isLoadingActivity = false,
  activityError = null,
  onLoadActivity,
  attachmentsSlot,
  relationsSlot,
}) => {
  const requirementNodes = useMemo(
    () =>
      (trace?.requirements ?? []).filter((node) =>
        node.implementingSubtasks.some((item) => item.id === subtask.id),
      ),
    [trace, subtask.id],
  );
  const criteria = useMemo(
    () =>
      requirementNodes.flatMap((node) =>
        node.acceptanceCriteria.map((criterion) => ({
          id: criterion.id,
          label: `${node.requirement.code} · ${criterion.code}`,
          text: criterion.text,
        })),
      ),
    [requirementNodes],
  );

  // Cek mandiri Developer: disimpan di server per kriteria, jadi tidak hilang saat status berubah.
  const checkByCriterion = useMemo(
    () => new Map(acceptanceChecks.map((check) => [check.acceptanceCriterionId, check])),
    [acceptanceChecks],
  );
  const checkedCount = criteria.filter((criterion) => checkByCriterion.has(criterion.id)).length;
  const allChecked = criteria.length === 0 || checkedCount === criteria.length;

  const [handoffMessage, setHandoffMessage] = useState('');
  // E2E-SDLC-FLOW P7 (AC-14): build dan lingkungan mengisi awal form siklus uji QA.
  const [handoffBuild, setHandoffBuild] = useState('');
  const [handoffEnvironment, setHandoffEnvironment] = useState('');
  const [rightTab, setRightTab] = useState<'comments' | 'activity'>('comments');
  const [showRelations, setShowRelations] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);

  const currentIndex = Math.max(
    0,
    FLOW.findIndex((step) => step.statuses.includes(subtask.status)),
  );
  // UXP-1: subtask yang dikembalikan QA memakai tahap yang sama, tetapi namanya jujur.
  const isRevision = subtask.status === 'changes_requested';
  const stepLabel = (index: number) =>
    isRevision && index === currentIndex ? 'Perlu perbaikan' : FLOW[index].label;
  const reviewerName = subtask.reviewedBy ? resolveMemberName?.(subtask.reviewedBy) : undefined;
  const canStart = canChangeStatus && subtask.status === 'todo';
  const canSend =
    canChangeStatus && (subtask.status === 'in_progress' || subtask.status === 'changes_requested');
  const area = getAreaLabel(subtask.deliveryArea);
  const currentStatusLabel = stepLabel(currentIndex);
  const requirementCodes = requirementNodes.map((node) => node.requirement.code);
  const scheduleRange = formatDateRange(subtask.startDate, subtask.dueDate);
  const totalCommentCount = useMemo(() => countThreadComments(comments), [comments]);

  const propertyItems: ClickUpPropertyItem[] = useMemo(
    () => [
      {
        id: 'status',
        label: 'Status',
        icon: <ListChecks className="h-3.5 w-3.5" />,
        value: (
          <Badge variant={STATUS_BADGE_VARIANT[subtask.status] ?? 'neutral'} size="sm">
            {currentStatusLabel}
          </Badge>
        ),
        isEmpty: false,
      },
      {
        id: 'assignee',
        label: 'PIC',
        icon: <User className="h-3.5 w-3.5" />,
        value: assigneeName ? (
          <span className="inline-flex items-center gap-2">
            <Avatar name={assigneeName} size="xs" />
            <span className="truncate font-medium">{assigneeName}</span>
          </span>
        ) : (
          'Belum ditugaskan'
        ),
        isEmpty: !assigneeName,
      },
      {
        id: 'schedule',
        label: 'Jadwal',
        icon: <Calendar className="h-3.5 w-3.5" />,
        value: scheduleRange || 'Belum dijadwalkan',
        isEmpty: !scheduleRange,
      },
      {
        id: 'priority',
        label: 'Prioritas',
        icon: <Flag className="h-3.5 w-3.5" />,
        value: (
          <Badge variant={TASK_PRIORITY_BADGE_VARIANT[subtask.priority] ?? 'neutral'} size="sm">
            {TASK_PRIORITY_LABELS[subtask.priority] ?? subtask.priority}
          </Badge>
        ),
        isEmpty: false,
      },
      {
        id: 'area',
        label: 'Area',
        icon: <Layers className="h-3.5 w-3.5" />,
        value: <span className="font-bold">{area || '—'}</span>,
        isEmpty: !area || area === '—',
      },
      {
        id: 'requirement',
        label: 'Requirement',
        icon: <Tag className="h-3.5 w-3.5" />,
        value:
          requirementCodes.length > 0 || criteria.length > 0 ? (
            <span className="inline-flex flex-wrap items-center gap-1.5 font-semibold text-[#3F6212] dark:text-[#B1E743]">
              <span>{requirementCodes.length > 0 ? requirementCodes.join(', ') : 'Linked'}</span>
              {criteria.length > 0 && (
                <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  {checkedCount}/{criteria.length} AC
                </span>
              )}
            </span>
          ) : (
            '—'
          ),
        isEmpty: requirementCodes.length === 0 && criteria.length === 0,
      },
      {
        id: 'effort',
        label: 'Effort',
        icon: <Gauge className="h-3.5 w-3.5" />,
        value: (
          <span>
            {subtask.effort
              ? (TASK_EFFORT_LABELS[subtask.effort] ?? subtask.effort.toUpperCase())
              : '—'}
          </span>
        ),
        isEmpty: !subtask.effort,
      },
      {
        id: 'blocker',
        label: 'Hambatan',
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
        value: isRevision ? (
          <Badge variant="blocked" size="sm">
            Perlu perbaikan dari QA
          </Badge>
        ) : (
          'Tidak ada'
        ),
        isEmpty: !isRevision,
      },
    ],
    [
      area,
      assigneeName,
      checkedCount,
      criteria.length,
      currentStatusLabel,
      isRevision,
      requirementCodes,
      scheduleRange,
      subtask.effort,
      subtask.priority,
      subtask.status,
    ],
  );

  const handleSelectTab = (tab: 'comments' | 'activity') => {
    setRightTab(tab);
    if (tab === 'activity' && onLoadActivity && activities.length === 0 && !isLoadingActivity) {
      onLoadActivity(1);
    }
  };

  const flowToolbar = (
    <div className="space-y-4">
      {isRevision && (
        <section
          aria-labelledby="subtask-revision"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800/70 dark:bg-amber-950/30"
        >
          <h2
            id="subtask-revision"
            className="text-sm font-bold text-amber-900 dark:text-amber-200"
          >
            {reviewerName ? `${reviewerName} meminta perbaikan` : 'QA meminta perbaikan'}
          </h2>
          {subtask.reviewNotes?.trim() ? (
            <FormattedText
              content={subtask.reviewNotes}
              className="mt-1 text-sm text-amber-950 dark:text-amber-100"
            />
          ) : (
            <p className="mt-1 text-sm text-amber-950 dark:text-amber-100">
              Belum ada catatan tertulis. Tanyakan detailnya di Diskusi di samping.
            </p>
          )}
          <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
            Perbaiki, cek ulang kriteria, lalu kirim lagi ke QA.
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <ol aria-label="Status subtask" className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {FLOW.map((step, index) => {
            const isCurrent = index === currentIndex;
            const isPast = index < currentIndex;
            return (
              <li key={step.label} className="min-w-[8rem] flex-1">
                <span
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`block rounded-lg px-3 py-2 text-center text-sm font-semibold ${
                    isCurrent
                      ? 'bg-stone-900 text-white dark:bg-[#B1E743] dark:text-[#141413]'
                      : isPast
                        ? 'bg-[#F1F9DC] text-[#3F6212] dark:bg-[#253014] dark:text-[#B1E743]'
                        : 'border border-dashed border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400'
                  }`}
                >
                  {stepLabel(index)}
                </span>
              </li>
            );
          })}
        </ol>
        {(canStart || canSend) && (
          <div className="flex flex-col items-end gap-1.5 max-sm:w-full max-sm:items-stretch">
            {canSend && (
              <Textarea
                label="Pesan untuk QA (opsional)"
                value={handoffMessage}
                onChange={(event) => setHandoffMessage(event.target.value)}
                rows={2}
                maxLength={1000}
                placeholder="Apa yang perlu QA tahu sebelum menguji?"
                className="w-full border-stone-300 bg-white px-3 py-2 text-sm font-normal focus:ring-brand-500/30 dark:border-stone-700 dark:bg-[#1C1A19] sm:w-80"
              />
            )}
            {canSend && (
              <div className="grid w-full grid-cols-2 gap-2 sm:w-80">
                {(
                  [
                    ['Build / versi (opsional)', handoffBuild, setHandoffBuild, 'mis. web-1.4.2'],
                    [
                      'Lingkungan (opsional)',
                      handoffEnvironment,
                      setHandoffEnvironment,
                      'mis. staging',
                    ],
                  ] as const
                ).map(([label, value, setValue, placeholder]) => (
                  <Input
                    key={label}
                    label={label}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    maxLength={100}
                    placeholder={placeholder}
                    className="min-h-[38px] border-stone-300 bg-white px-3 py-2 text-sm font-normal focus:ring-brand-500/30 dark:border-stone-700 dark:bg-[#1C1A19]"
                  />
                ))}
              </div>
            )}
            {canStart ? (
              <Button variant="primary" isLoading={isUpdatingStatus} onClick={onStart}>
                Mulai dikerjakan
              </Button>
            ) : (
              <Button
                variant="primary"
                isLoading={isUpdatingStatus}
                disabled={!allChecked}
                onClick={() =>
                  onSendToQa(formatQaHandoffBody(handoffMessage, handoffBuild, handoffEnvironment))
                }
              >
                Kirim ke QA
              </Button>
            )}
            {canSend && (
              <span className="text-xs text-stone-600 dark:text-stone-400">
                {allChecked
                  ? 'Semua kriteria sudah dicek.'
                  : `Cek semua kriteria dulu (${checkedCount}/${criteria.length}).`}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const sideRail = (
    <aside
      aria-label="Komentar dan aktivitas subtask"
      className={`${cardClass} overflow-hidden lg:sticky lg:top-24`}
    >
      <div
        role="tablist"
        aria-label="Panel komunikasi subtask"
        className="grid grid-cols-2 border-b border-stone-200/80 bg-stone-50/80 p-1 dark:border-stone-800 dark:bg-stone-900/60"
      >
        <button
          type="button"
          role="tab"
          id="subtask-tab-comments"
          aria-selected={rightTab === 'comments'}
          aria-controls="subtask-panel-comments"
          onClick={() => handleSelectTab('comments')}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
            rightTab === 'comments'
              ? 'bg-white text-stone-900 shadow-xs dark:bg-[#1C1A19] dark:text-stone-100'
              : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Komentar</span>
          <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {totalCommentCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          id="subtask-tab-activity"
          aria-selected={rightTab === 'activity'}
          aria-controls="subtask-panel-activity"
          onClick={() => handleSelectTab('activity')}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
            rightTab === 'activity'
              ? 'bg-white text-stone-900 shadow-xs dark:bg-[#1C1A19] dark:text-stone-100'
              : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Aktivitas</span>
          <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {activityTotal || activities.length}
          </span>
        </button>
      </div>

      {rightTab === 'comments' ? (
        <div id="subtask-panel-comments" role="tabpanel" aria-labelledby="subtask-tab-comments">
          <SubtaskCommentBox
            comments={comments}
            currentUserId={currentUserId}
            members={members}
            title="Diskusi"
            placeholder="Tulis pesan untuk tim… (Ctrl / ⌘ + Enter untuk kirim)"
            onPostComment={onPostComment}
            onUpdateComment={onUpdateComment}
            onDeleteComment={onDeleteComment}
            maxHeight="max-h-[480px]"
          />
        </div>
      ) : (
        <div
          id="subtask-panel-activity"
          role="tabpanel"
          aria-labelledby="subtask-tab-activity"
          className="max-h-[560px] overflow-y-auto p-4"
        >
          <TaskDetailActivityTab
            activities={activities}
            activityTotal={activityTotal}
            activityPage={activityPage}
            isLoadingActivity={isLoadingActivity}
            activityError={activityError}
            onLoadActivity={onLoadActivity ?? (() => {})}
            pageSize={activityPageSize}
          />
        </div>
      )}
    </aside>
  );

  return (
    <TaskDetailPageFrame
      title={subtask.title}
      backLabel="Tugas Saya"
      onClose={onBack}
      propertiesBar={
        <SubtaskHeaderBar
          taskId={subtask.id}
          areaLabel={area}
          parentTitle={parentTask?.title}
          onOpenParent={onOpenFeature}
        />
      }
      headerActions={
        parentTask ? (
          <Button variant="outline" size="sm" onClick={onOpenFeature}>
            Buka Feature
          </Button>
        ) : undefined
      }
      toolbar={flowToolbar}
      sideRail={sideRail}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <ClickUpPropertiesGrid
          ariaLabel="Info subtask"
          items={propertyItems}
          footer={
            parentTask ? (
              <button
                type="button"
                onClick={onOpenFeature}
                className="text-xs font-medium text-stone-700 underline underline-offset-2 hover:text-stone-900 dark:text-stone-300 dark:hover:text-stone-100"
              >
                Lihat PRD lengkap Feature ini
              </button>
            ) : undefined
          }
        />

        <ExpandableSpecSection
          id="subtask-todo"
          title="Yang dikerjakan"
          content={subtask.description}
          emptyText="Belum ada deskripsi pekerjaan."
        />

        <section aria-labelledby="subtask-ac" className={cardClass}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-200/80 px-5 py-4 dark:border-stone-800">
            <h2 id="subtask-ac" className={cardTitleClass}>
              Selesai jika
            </h2>
            {criteria.length > 0 && (
              <span className="text-xs text-stone-600 dark:text-stone-400">
                {checkedCount} dari {criteria.length} dicek
                {criteriaLockedReason ? ` · ${criteriaLockedReason}` : ''}
              </span>
            )}
          </div>
          {criteria.length > 0 && (
            <div className="px-5 pt-3">
              <ProgressBar
                value={checkedCount}
                max={criteria.length}
                showPercentage={false}
                size="sm"
                variant={allChecked ? 'emerald' : 'brand'}
              />
            </div>
          )}
          {criteria.length === 0 ? (
            <p className="px-5 py-4 text-sm text-stone-500 dark:text-stone-400">
              Subtask ini belum tertaut ke requirement, jadi belum ada kriteria untuk dicek.
            </p>
          ) : (
            <ul>
              {criteria.map((criterion) => (
                <li
                  key={criterion.id}
                  className="border-b border-stone-100 last:border-b-0 dark:border-stone-800/70"
                >
                  <Checkbox
                    id={`criterion-${criterion.id}`}
                    checked={checkByCriterion.has(criterion.id)}
                    disabled={!canCheckCriteria}
                    onChange={() =>
                      onToggleCriterion?.(criterion.id, !checkByCriterion.has(criterion.id))
                    }
                    className={`w-full items-start gap-3 px-5 py-3.5 ${canCheckCriteria ? 'cursor-pointer' : 'cursor-default opacity-100'}`}
                    label={
                      <span className="flex flex-col gap-0.5">
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                          {criterion.label}
                        </span>
                        <span className="text-sm font-normal leading-relaxed text-stone-800 dark:text-stone-200">
                          {criterion.text}
                        </span>
                        {checkByCriterion.get(criterion.id) && (
                          <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                            Dicek oleh {checkByCriterion.get(criterion.id)!.checkedByName}
                          </span>
                        )}
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="px-5 py-3 text-xs text-stone-600 dark:text-stone-400">
            Centang ini cek mandiri Developer dan tersimpan, jadi QA ikut melihatnya. QA tetap
            memverifikasi lewat Test Case.
          </p>
        </section>

        {testExecutions !== undefined && (
          <DeveloperTestCasesSection
            requirementNodes={requirementNodes}
            executions={testExecutions}
            error={testExecutionsError}
          />
        )}

        {(attachmentsSlot || relationsSlot) && (
          <div className="space-y-3">
            {attachmentsSlot && (
              <section aria-label="Lampiran bukti dan file" className={cardClass}>
                <button
                  type="button"
                  aria-expanded={showAttachments}
                  onClick={() => setShowAttachments((current) => !current)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-900/50"
                >
                  <span className="inline-flex items-center gap-2">
                    <Paperclip className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                    Lampiran Bukti &amp; File
                  </span>
                  {showAttachments ? (
                    <ChevronUp className="h-4 w-4 text-stone-400" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-stone-400" aria-hidden="true" />
                  )}
                </button>
                {showAttachments && (
                  <div className="border-t border-stone-100 p-4 dark:border-stone-800">
                    {attachmentsSlot}
                  </div>
                )}
              </section>
            )}

            {relationsSlot && (
              <section aria-label="Relasi dan hambatan" className={cardClass}>
                <button
                  type="button"
                  aria-expanded={showRelations}
                  onClick={() => setShowRelations((current) => !current)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-900/50"
                >
                  <span className="inline-flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                    Relasi &amp; Hambatan
                  </span>
                  {showRelations ? (
                    <ChevronUp className="h-4 w-4 text-stone-400" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-stone-400" aria-hidden="true" />
                  )}
                </button>
                {showRelations && (
                  <div className="border-t border-stone-100 p-4 dark:border-stone-800">
                    {relationsSlot}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </TaskDetailPageFrame>
  );
};
