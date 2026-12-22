import { FeatureScheduleConstraintBadge } from '../../molecules/FeatureScheduleConstraint';
import React from 'react';
import { Check, ChevronDown, Circle, FileText, Hand, LayoutList, Table2 } from 'lucide-react';
import { TASK_DESCRIPTION_MAX_LENGTH } from '@qlick/contracts';
import type { ParentTaskDeliveryTrace, ProductBrief, Requirement, Task } from '@qlick/contracts';
import { Button } from '../../atoms/Button';
import { FormattedText } from '../../molecules/FormattedText';
import { RichTextEditor } from '../../molecules/RichTextEditor';
import { TaskStatusBadge } from '../../molecules/TaskStatusBadge';
import { FeatureReferencesAndMedia } from './FeatureReferencesAndMedia';
import {
  formatDateRange,
  formatShortDate,
  getAreaLabel,
  getInitials,
} from '../../../../lib/utils/featureDisplay';
import type { BugSeverity, BugStatus } from '@qlick/contracts';
import { summarizeFeatureBugs } from '../../../../lib/utils/bugLabels';

const cardClass =
  'rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-[#1C1A19]';
const cardTitleClass = 'text-base font-bold text-stone-900 dark:text-stone-100';
const codeChipClass =
  'rounded-md bg-[#F1F9DC] px-1.5 py-0.5 text-[11px] font-bold text-[#3F6212] dark:bg-[#253014] dark:text-[#B1E743]';

const PRIORITY_LABELS: Record<string, string> = {
  urgent: 'Mendesak',
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

function RailCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <aside aria-label={title} className={`${cardClass} p-5`}>
      <h3 className={`${cardTitleClass} mb-3`}>{title}</h3>
      {children}
    </aside>
  );
}

/** Dua kolom: konten utama dan panel kanan (di bawah konten pada layar sempit). */
export const FeatureStageLayout: React.FC<{
  main: React.ReactNode;
  rail?: React.ReactNode;
}> = ({ main, rail }) => (
  <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
    <div className="flex min-w-0 flex-col gap-4">{main}</div>
    {rail && <div className="flex min-w-0 flex-col gap-4">{rail}</div>}
  </div>
);

export interface FeaturePlanSummaryProps {
  task: Task;
  canEdit: boolean;
  messageCount: number;
  /** Simpan ide awal (deskripsi Feature) langsung di tahap Plan. */
  onSaveIdea: (description: string | null) => Promise<void>;
  /** Isi diskusi tim; ditampilkan di bagian yang bisa dibuka-tutup. */
  discussion: React.ReactNode;
  /** Sembunyikan kartu ide awal karena Feature Spec sudah menampilkannya (hindari tampil dua kali). */
  hideIdea?: boolean;
}

/** Tahap Plan untuk Feature tersimpan: ide awal, lalu diskusi tim (tertutup secara default). */
export const FeaturePlanSummary: React.FC<FeaturePlanSummaryProps> = ({
  task,
  canEdit,
  messageCount,
  onSaveIdea,
  discussion,
  hideIdea = false,
}) => {
  const [isDiscussionOpen, setIsDiscussionOpen] = React.useState(false);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [draft, setDraft] = React.useState('');
  const startEditing = () => {
    setDraft(task.description ?? '');
    setIsEditing(true);
  };
  const saveIdea = async () => {
    setIsSaving(true);
    try {
      await onSaveIdea(draft.trim() || null);
      setIsEditing(false);
    } catch {
      // Pesan galat sudah ditampilkan oleh pemanggil; editor tetap terbuka.
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <>
      {!hideIdea && (
        <section aria-labelledby="feature-plan-idea" className={`${cardClass} p-5`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#3F6212] dark:text-[#B1E743]" aria-hidden="true" />
              <h2 id="feature-plan-idea" className={cardTitleClass}>
                Ide awal
              </h2>
              <span className="hidden sm:inline-flex rounded-full bg-[#F1F9DC] px-2 py-0.5 text-[11px] font-semibold text-[#3F6212] dark:bg-[#253014] dark:text-[#B1E743]">
                Dokumen Konsep · Tabel, Grafik &amp; Diagram
              </span>
            </div>
            {canEdit && !isEditing && (
              <Button size="sm" variant="outline" onClick={startEditing}>
                Ubah
              </Button>
            )}
          </div>
          {isEditing ? (
            <div className="space-y-3">
              <RichTextEditor
                id="feature-plan-idea-editor"
                ariaLabel="Ide awal"
                value={draft}
                onChange={setDraft}
                defaultTab="write"
                minRows={6}
                characterLimit={TASK_DESCRIPTION_MAX_LENGTH}
                placeholder="Tulis konteks ide, sisipkan tabel metrik, grafik JSON, atau diagram alur Mermaid..."
              />
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isSaving}
                  onClick={() => setIsEditing(false)}
                >
                  Batal
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={isSaving}
                  disabled={draft.trim().length > TASK_DESCRIPTION_MAX_LENGTH}
                  onClick={() => void saveIdea()}
                >
                  Simpan
                </Button>
              </div>
            </div>
          ) : task.description?.trim() ? (
            <div className="rounded-xl border border-stone-200/70 bg-stone-50/40 p-4 dark:border-stone-800 dark:bg-stone-900/30">
              <FormattedText
                content={task.description}
                className="text-sm text-stone-700 dark:text-stone-300"
              />
            </div>
          ) : (
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Belum ada ide yang ditulis untuk Feature ini.
            </p>
          )}
        </section>
      )}
      <section className={cardClass}>
        <button
          type="button"
          aria-expanded={isDiscussionOpen}
          aria-controls="feature-plan-discussion"
          onClick={() => setIsDiscussionOpen((open) => !open)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl p-5 text-left"
        >
          <span>
            <span className={`${cardTitleClass} block`}>Diskusi tim ({messageCount})</span>
            <span className="block text-xs text-stone-600 dark:text-stone-400">
              Catatan dari Dev dan QA untuk Feature ini.
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-stone-500 transition-transform ${
              isDiscussionOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
        {isDiscussionOpen && (
          <div
            id="feature-plan-discussion"
            className="border-t border-stone-200/80 p-4 dark:border-stone-800"
          >
            {discussion}
          </div>
        )}
      </section>
    </>
  );
};

export const FeaturePlanRail: React.FC<{
  hasIdea: boolean;
  messageCount: number;
  requirementCount: number;
  subtaskCount: number;
  /** Plan dianggap selesai bila Feature sudah diterapkan (punya subtask). */
  isDone: boolean;
  onContinue: () => void;
}> = ({ hasIdea, messageCount, requirementCount, subtaskCount, isDone, onContinue }) => (
  <RailCard title="Ringkasan Plan">
    <p className="mb-3 text-sm font-semibold text-stone-900 dark:text-stone-100">
      {isDone ? 'Plan sudah selesai' : 'Plan belum selesai'}
    </p>
    <ul className="mb-4 space-y-2 text-sm text-stone-800 dark:text-stone-200">
      <li className="flex items-center gap-2">
        {hasIdea ? (
          <Check aria-hidden="true" className="h-4 w-4 text-[#3F6212]" />
        ) : (
          <Circle aria-hidden="true" className="h-4 w-4 text-stone-400" />
        )}
        {hasIdea ? 'Ide sudah ditulis' : 'Ide belum ditulis'}
      </li>
      <li className="flex items-center gap-2">
        <Check aria-hidden="true" className="h-4 w-4 text-[#3F6212]" />
        {messageCount} pesan diskusi
      </li>
      <li className="flex items-center gap-2">
        <Check aria-hidden="true" className="h-4 w-4 text-[#3F6212]" />
        {requirementCount} requirement · {subtaskCount} subtask
      </li>
    </ul>
    <Button variant="outline" className="w-full" onClick={onContinue}>
      Lihat PRD
    </Button>
  </RailCard>
);

export interface FeaturePrdSummaryProps {
  productBrief: ProductBrief | null;
  briefError?: string | null;
  trace: ParentTaskDeliveryTrace | null;
  /** Dipakai bila jejak delivery belum tersedia. */
  fallbackRequirements?: Requirement[];
  showBrief: boolean;
  onEditBrief: () => void;
  onManageRequirements: () => void;
  /** E2E-SDLC-FLOW P7: QA baru bisa memulai siklus uji setelah Brief disetujui. */
  canApproveBrief?: boolean;
  onApproveBrief?: () => Promise<void> | void;
  workspaceId?: string;
  taskId?: string;
  canManageReferences?: boolean;
  /** UXP-5 (F14): false untuk peran baca saja; tombol ubah menjadi "Lihat". */
  canEdit?: boolean;
  /** Slot editor inline Product Brief & Requirement agar tetap berada di ?tahap=prd. */
  isEditingBrief?: boolean;
  briefInlineEditor?: React.ReactNode;
  isManagingRequirements?: boolean;
  requirementsInlineEditor?: React.ReactNode;
}

const BRIEF_STATUS_LABELS: Record<string, { label: string; className: string }> = {
  draft: {
    label: 'Draft',
    className: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  },
  in_review: {
    label: 'Menunggu persetujuan',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  },
  approved: {
    label: 'Disetujui',
    className: 'bg-[#F1F9DC] text-[#3F6212] dark:bg-[#253014] dark:text-[#B1E743]',
  },
};

export const FeaturePrdSummary: React.FC<FeaturePrdSummaryProps> = ({
  productBrief,
  briefError,
  trace,
  fallbackRequirements = [],
  showBrief,
  onEditBrief,
  onManageRequirements,
  canApproveBrief = false,
  onApproveBrief,
  workspaceId,
  taskId,
  canManageReferences,
  canEdit = true,
  isEditingBrief = false,
  briefInlineEditor,
  isManagingRequirements = false,
  requirementsInlineEditor,
}) => {
  const version = productBrief?.currentVersion;
  const briefStatus = productBrief?.document?.status;
  const statusCopy = briefStatus ? BRIEF_STATUS_LABELS[briefStatus] : undefined;
  const [approving, setApproving] = React.useState(false);
  const [reqViewMode, setReqViewMode] = React.useState<'list' | 'table'>('list');
  const canApprove =
    canApproveBrief && Boolean(onApproveBrief) && Boolean(version) && briefStatus !== 'approved';
  const handleApprove = async () => {
    if (!onApproveBrief || approving) return;
    setApproving(true);
    try {
      await onApproveBrief();
    } finally {
      setApproving(false);
    }
  };
  const nodes = trace?.requirements ?? [];
  const totalRequirements = nodes.length || fallbackRequirements.length;
  const requirementsWithAc = nodes.filter(
    (node) => node.acceptanceCriteria.filter((c) => c.status === 'active').length > 0,
  ).length;
  const requirementsWithSubtasks = nodes.filter(
    (node) => node.implementingSubtasks.length > 0,
  ).length;
  const acCoveragePct =
    totalRequirements > 0 ? Math.round((requirementsWithAc / totalRequirements) * 100) : 0;

  return (
    <>
      {totalRequirements > 0 && (
        <section
          aria-label="Ringkasan cakupan PRD"
          className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-stone-900 dark:text-stone-100">
              {totalRequirements} Requirement
            </span>
            <span className="text-stone-500 dark:text-stone-400">
              • {requirementsWithAc}/{totalRequirements} punya AC ({acCoveragePct}%)
            </span>
            <span className="text-stone-500 dark:text-stone-400">
              • {requirementsWithSubtasks}/{totalRequirements} punya Subtask
            </span>
          </div>
          <div className="flex items-center gap-2 min-w-[140px]">
            <div className="h-2 w-28 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
              <div
                style={{ width: `${acCoveragePct}%` }}
                className="h-full rounded-full bg-[#7CB518] transition-all duration-300 dark:bg-[#B1E743]"
              />
            </div>
            <span className="font-mono text-xs font-bold text-[#3F6212] dark:text-[#B1E743]">
              {acCoveragePct}%
            </span>
          </div>
        </section>
      )}

      {showBrief && (
        <section aria-label="Product Brief" className={`${cardClass} p-5`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className={cardTitleClass}>Product Brief</h2>
              {statusCopy && (
                <span
                  data-testid="product-brief-status"
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCopy.className}`}
                >
                  {statusCopy.label}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {canApprove && (
                <Button size="sm" onClick={() => void handleApprove()} disabled={approving}>
                  {approving ? 'Menyetujui…' : 'Setujui Brief'}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={onEditBrief}>
                {isEditingBrief ? 'Tutup' : canEdit ? 'Edit' : 'Lihat'}
              </Button>
            </div>
          </div>
          {canApprove && !isEditingBrief && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
              QA belum bisa memulai siklus uji sampai Brief disetujui.
            </p>
          )}
          {isEditingBrief && briefInlineEditor ? (
            <div className="mt-3 border-t border-stone-100 pt-4 dark:border-stone-800">
              {briefInlineEditor}
            </div>
          ) : briefError ? (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {briefError}
            </p>
          ) : version ? (
            <div className="space-y-4">
              {version.contentMarkdown.trim() && (
                <div className="rounded-xl border border-stone-200/70 bg-stone-50/40 p-4 dark:border-stone-800 dark:bg-stone-900/30">
                  <FormattedText
                    content={version.contentMarkdown}
                    className="text-sm text-stone-700 dark:text-stone-300"
                  />
                </div>
              )}
              {(version.inScope.length > 0 || version.outScope.length > 0) && (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {(
                    [
                      ['in', 'Dalam scope', version.inScope],
                      ['out', 'Di luar scope', version.outScope],
                    ] as const
                  ).map(([kind, label, items]) => (
                    <div
                      key={label}
                      className={`rounded-xl border p-3.5 ${
                        kind === 'in'
                          ? 'border-[#B1E743]/40 bg-[#F1F9DC]/35 dark:border-[#B1E743]/25 dark:bg-[#253014]/35'
                          : 'border-stone-200/80 bg-stone-50/70 dark:border-stone-800 dark:bg-stone-900/40'
                      }`}
                    >
                      <h3
                        className={`mb-2 text-[11px] font-bold uppercase tracking-wide ${
                          kind === 'in'
                            ? 'text-[#3F6212] dark:text-[#B1E743]'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        {label}
                      </h3>
                      {items.length > 0 ? (
                        <ul className="list-disc space-y-1 pl-4 text-sm text-stone-700 dark:text-stone-300">
                          {items.map((item) => (
                            <li key={item.id}>{item.text}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-stone-500">—</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Belum ada Product Brief. Pilih Edit untuk menulis konteks dan scope Feature.
            </p>
          )}
        </section>
      )}

      {workspaceId && taskId && (
        <FeatureReferencesAndMedia
          workspaceId={workspaceId}
          taskId={taskId}
          canManage={Boolean(canManageReferences)}
        />
      )}

      <section aria-label="Requirement dan Acceptance Criteria" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className={cardTitleClass}>Requirement &amp; Acceptance Criteria</h2>
            {nodes.length > 0 && !isManagingRequirements && (
              <div
                role="tablist"
                aria-label="Tampilan Requirement"
                className="flex items-center gap-0.5 rounded-lg border border-stone-200/80 bg-stone-100 p-0.5 dark:border-stone-700 dark:bg-stone-800/80"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={reqViewMode === 'list'}
                  onClick={() => setReqViewMode('list')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                    reqViewMode === 'list'
                      ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  <LayoutList className="h-3 w-3" aria-hidden="true" />
                  <span>Daftar</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={reqViewMode === 'table'}
                  onClick={() => setReqViewMode('table')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                    reqViewMode === 'table'
                      ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-900 dark:text-stone-100'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  <Table2 className="h-3 w-3" aria-hidden="true" />
                  <span>Tabel Matriks</span>
                </button>
              </div>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={onManageRequirements}>
            {isManagingRequirements ? 'Tutup' : canEdit ? 'Kelola' : 'Lihat'}
          </Button>
        </div>
        {isManagingRequirements && requirementsInlineEditor ? (
          <div className="border-t border-stone-100 p-5 dark:border-stone-800">
            {requirementsInlineEditor}
          </div>
        ) : nodes.length > 0 ? (
          reqViewMode === 'table' ? (
            <div className="overflow-x-auto border-t border-stone-100 dark:border-stone-800">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-900/70 dark:text-stone-400">
                    <th className="px-4 py-2.5">Kode</th>
                    <th className="px-4 py-2.5">Requirement</th>
                    <th className="px-4 py-2.5">Acceptance Criteria</th>
                    <th className="px-4 py-2.5">Subtask</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {nodes.map((node) => {
                    const activeCriteria = node.acceptanceCriteria.filter(
                      (c) => c.status === 'active',
                    );
                    return (
                      <tr
                        key={node.requirement.id}
                        className="align-top hover:bg-stone-50/70 dark:hover:bg-stone-900/40"
                      >
                        <td className="px-4 py-3 font-bold whitespace-nowrap text-[#3F6212] dark:text-[#B1E743]">
                          {node.requirement.code}
                        </td>
                        <td className="px-4 py-3 font-semibold text-stone-900 dark:text-stone-100">
                          {node.requirement.title}
                        </td>
                        <td className="px-4 py-3 text-stone-700 dark:text-stone-300">
                          {activeCriteria.length > 0 ? (
                            <ul className="space-y-1">
                              {activeCriteria.map((criterion) => (
                                <li key={criterion.id} className="flex gap-2">
                                  <span className="shrink-0 font-mono text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                    {criterion.code}
                                  </span>
                                  <span>{criterion.text}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-300">Belum ada AC</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono font-semibold text-stone-700 dark:text-stone-300">
                          {node.implementingSubtasks.length} subtask
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
              {nodes.map((node) => (
                <li key={node.requirement.id} className="px-5 py-4">
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    <span className="mr-2 text-[#3F6212] dark:text-[#B1E743]">
                      {node.requirement.code}
                    </span>
                    {node.requirement.title}
                  </p>
                  {node.acceptanceCriteria.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {node.acceptanceCriteria
                        .filter((criterion) => criterion.status === 'active')
                        .map((criterion) => (
                          <li
                            key={criterion.id}
                            className="flex gap-3 text-sm text-stone-700 dark:text-stone-300"
                          >
                            <span className="w-12 shrink-0 text-xs font-semibold text-stone-500 dark:text-stone-400">
                              {criterion.code}
                            </span>
                            <span>{criterion.text}</span>
                          </li>
                        ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                      Belum ada Acceptance Criteria.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )
        ) : fallbackRequirements.length > 0 ? (
          <ul className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
            {fallbackRequirements.map((requirement) => (
              <li key={requirement.id} className="px-5 py-3 text-sm font-semibold">
                <span className="mr-2 text-[#3F6212] dark:text-[#B1E743]">{requirement.code}</span>
                {requirement.title}
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-stone-100 p-5 text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
            {canEdit
              ? 'Belum ada Requirement tertaut. Pilih Kelola untuk menambahkan.'
              : 'Belum ada Requirement tertaut.'}
          </p>
        )}
      </section>
    </>
  );
};

export interface FeaturePrdRailProps {
  productBrief: ProductBrief | null;
  trace: ParentTaskDeliveryTrace | null;
  showBrief: boolean;
  onContinue: () => void;
}

export const FeaturePrdRail: React.FC<FeaturePrdRailProps> = ({
  productBrief,
  trace,
  showBrief,
  onContinue,
}) => {
  const nodes = trace?.requirements ?? [];
  const totalAc = nodes.reduce((sum, node) => sum + node.totalAcceptanceCriteria, 0);
  const version = productBrief?.currentVersion;
  const checks: Array<{ label: string; ok: boolean }> = [
    ...(showBrief
      ? [
          {
            label: 'Konteks dan scope terisi',
            ok: Boolean(version && (version.contentMarkdown.trim() || version.inScope.length > 0)),
          },
        ]
      : []),
    { label: `${nodes.length} requirement`, ok: nodes.length > 0 },
    {
      label: `Setiap requirement punya AC (${totalAc})`,
      ok: nodes.length > 0 && nodes.every((node) => node.totalAcceptanceCriteria > 0),
    },
  ];

  return (
    <RailCard title="Kelengkapan PRD">
      <ul className="space-y-2">
        {checks.map((check) => (
          <li key={check.label} className="flex items-start gap-2 text-sm">
            {check.ok ? (
              <Check
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-[#3F6212] dark:text-[#B1E743]"
              />
            ) : (
              <Circle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-stone-300 dark:text-stone-600"
              />
            )}
            <span className="text-stone-700 dark:text-stone-300">
              {check.label}
              <span className="sr-only">{check.ok ? ' — terpenuhi' : ' — belum terpenuhi'}</span>
            </span>
          </li>
        ))}
      </ul>
      <Button variant="primary" className="mt-4 w-full" onClick={onContinue}>
        Lanjut ke Task
      </Button>
    </RailCard>
  );
};

export interface FeatureRootTaskBarProps {
  task: Task;
  trace: ParentTaskDeliveryTrace | null;
  canEditDetails?: boolean;
  onEditTask: () => void;
}

/**
 * Slim single-strip Root Task summary bar for unified `?tahap=task` Split-View.
 * Title, Status, Priority, Schedule, and PIC live in FeaturePropertiesBar above.
 */
export const FeatureRootTaskBar: React.FC<FeatureRootTaskBarProps> = ({
  task,
  trace,
  canEditDetails = true,
  onEditTask,
}) => {
  const requirementCodes = (trace?.requirements ?? []).map((node) => node.requirement.code);
  const summaryNote = task.description?.trim();

  return (
    <section
      aria-label="Root task"
      className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
          <span className="font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
            Root task
          </span>
          {requirementCodes.length > 0 && (
            <span className="font-semibold text-stone-800 dark:text-stone-200">
              • Mencakup {requirementCodes.join(', ')}
            </span>
          )}
        </div>
        {summaryNote && (
          <p className="line-clamp-1 text-xs text-stone-500 dark:text-stone-400">{summaryNote}</p>
        )}
      </div>
      <Button variant="outline" size="sm" onClick={onEditTask}>
        {canEditDetails ? 'Edit detail' : 'Lihat detail'}
      </Button>
    </section>
  );
};

export interface FeatureTaskSummaryProps {
  task: Task;
  subtasks: Task[];
  trace: ParentTaskDeliveryTrace | null;
  members: Array<{ userId: string; user?: { name: string } }>;
  isSubtask: boolean;
  canPlan: boolean;
  /** UXP-5 (F14): false untuk peran baca saja; "Edit detail"/"Kelola" menjadi aksi lihat. */
  canEditDetails?: boolean;
  onEditTask: () => void;
  onOpenSubtask: (subtaskId: string) => void;
  onManageSubtasks: () => void;
  onAddSubtask: () => void;
}

export const FeatureTaskSummary: React.FC<FeatureTaskSummaryProps> = ({
  task,
  subtasks,
  trace,
  members,
  isSubtask,
  canPlan,
  canEditDetails = true,
  onEditTask,
  onOpenSubtask,
  onManageSubtasks,
  onAddSubtask,
}) => {
  const requirementCodes = (trace?.requirements ?? []).map((node) => node.requirement.code);
  const memberName = (userId?: string | null) =>
    members.find((member) => member.userId === userId)?.user?.name;
  const codesFor = (subtaskId: string) =>
    (trace?.requirements ?? [])
      .filter((node) => node.implementingSubtasks.some((item) => item.id === subtaskId))
      .map((node) => node.requirement.code);

  return (
    <>
      <section aria-label="Root task" className={`${cardClass} p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              {isSubtask ? 'Subtask' : 'Root task'}
            </p>
            <h2 className={`${cardTitleClass} mt-1`}>{task.title}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600 dark:text-stone-400">
              {requirementCodes.length > 0 && <span>Mencakup {requirementCodes.join(', ')}</span>}
              <TaskStatusBadge state={task.status} />
            </p>
          </div>
          <dl className="flex gap-6 text-sm">
            {[
              ['Mulai', formatShortDate(task.startDate) || '—'],
              ['Tenggat', formatShortDate(task.dueDate) || '—'],
              ['Prioritas', PRIORITY_LABELS[task.priority] ?? task.priority],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-stone-500 dark:text-stone-400">{label}</dt>
                <dd className="font-bold text-stone-900 dark:text-stone-100">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={onEditTask}>
            {canEditDetails ? 'Edit detail' : 'Lihat detail'}
          </Button>
        </div>
      </section>

      {!isSubtask && (
        <section aria-label="Subtask" className={cardClass}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <h2 className={cardTitleClass}>Subtask ({subtasks.length})</h2>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onManageSubtasks}>
                {canEditDetails ? 'Kelola' : 'Lihat semua'}
              </Button>
              {canPlan && (
                <Button variant="outline" size="sm" onClick={onAddSubtask}>
                  + Subtask
                </Button>
              )}
            </div>
          </div>
          {subtasks.length > 0 ? (
            <ul className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
              {subtasks.map((subtask) => {
                const codes = codesFor(subtask.id);
                const assignee = memberName(subtask.assigneeId);
                return (
                  <li key={subtask.id}>
                    <button
                      type="button"
                      onClick={() => onOpenSubtask(subtask.id)}
                      className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3.5 text-left hover:bg-stone-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#7CB518] dark:hover:bg-stone-900"
                    >
                      <span className="w-9 shrink-0 rounded-md bg-stone-100 px-1.5 py-0.5 text-center text-[11px] font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                        {getAreaLabel(subtask.deliveryArea)}
                      </span>
                      <span className="flex min-w-0 flex-1 basis-56 flex-wrap items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                        <span>{subtask.title}</span>
                        <FeatureScheduleConstraintBadge
                          constraint={subtask.featureScheduleConstraint}
                        />
                        <TaskStatusBadge state={subtask.status} />
                      </span>
                      <span className="flex flex-wrap gap-1">
                        {codes.map((code) => (
                          <span key={code} className={codeChipClass}>
                            {code}
                          </span>
                        ))}
                      </span>
                      <span className="w-28 shrink-0 text-xs text-stone-500 dark:text-stone-400">
                        {formatDateRange(subtask.startDate, subtask.dueDate)}
                      </span>
                      {!assignee && subtask.assignmentMode === 'open' ? (
                        <span
                          title="Terbuka — tersedia untuk diambil"
                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-stone-200 px-2 text-[11px] font-bold text-stone-700 dark:bg-stone-700 dark:text-stone-200"
                        >
                          <Hand className="h-3.5 w-3.5" aria-hidden="true" />
                          Terbuka
                        </span>
                      ) : (
                        <span
                          title={assignee ?? 'Belum ada assignee'}
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-stone-200 text-[10px] font-bold text-stone-700 dark:bg-stone-700 dark:text-stone-200"
                        >
                          {getInitials(assignee)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="border-t border-stone-100 p-5 text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
              Belum ada subtask. Pilih + Subtask untuk membuatnya dari requirement.
            </p>
          )}
        </section>
      )}
    </>
  );
};

export interface FeatureBugRailProps {
  /** Undefined while loading. */
  state?: {
    bugs: Array<{ status: BugStatus; severity: BugSeverity }>;
    error: string | null;
    permissionDenied: boolean;
  };
  onOpenBugs: () => void;
}

/**
 * FEATURE-BUG-SIGNALS: Bug yang belum selesai pada Feature ini, terlihat di tahap Task tanpa membuka
 * tab Bug. "Belum selesai" = bukan terverifikasi dan bukan ditolak.
 */
export const FeatureBugRail: React.FC<FeatureBugRailProps> = ({ state, onOpenBugs }) => {
  if (state?.permissionDenied) return null;
  const summary = state ? summarizeFeatureBugs(state.bugs) : null;
  return (
    <RailCard title="Bug Feature">
      {!state ? (
        <p className="text-sm text-stone-500 dark:text-stone-400">Memuat Bug…</p>
      ) : state.error ? (
        <p className="text-sm text-rose-700 dark:text-rose-300">{state.error}</p>
      ) : summary && summary.active > 0 ? (
        <div className="space-y-1">
          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            {summary.active} Bug belum selesai
          </p>
          {summary.criticalHighActive > 0 ? (
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
              {summary.criticalHighActive} kritis/tinggi — menahan rilis
            </p>
          ) : (
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Tidak ada yang kritis/tinggi.
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-[#3F6212] dark:text-[#B1E743]">
          {summary && summary.total > 0 ? 'Semua Bug sudah selesai.' : 'Belum ada Bug.'}
        </p>
      )}
      <Button className="mt-3" variant="outline" size="sm" onClick={onOpenBugs}>
        Lihat Bug
      </Button>
    </RailCard>
  );
};

export interface FeatureTaskRailProps {
  trace: ParentTaskDeliveryTrace | null;
  /** The Feature's Spec has been applied (Plan → PRD → Task → Apply). */
  specApplied?: boolean;
  /** UXP-5: peran baca saja tidak diarahkan ke "Kelola". */
  canEdit?: boolean;
}

export const FeatureTaskRail: React.FC<FeatureTaskRailProps> = ({
  trace,
  specApplied = false,
  canEdit = true,
}) => {
  const nodes = trace?.requirements ?? [];
  const uncovered = nodes.filter((node) => node.totalImplementingSubtasks === 0).length;

  return (
    <RailCard title="Cakupan requirement">
      {nodes.length > 0 ? (
        <>
          <ul className="space-y-2">
            {nodes.map((node) => (
              <li
                key={node.requirement.id}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="min-w-0 text-stone-700 dark:text-stone-300">
                  <span className="mr-1.5 font-bold text-[#3F6212] dark:text-[#B1E743]">
                    {node.requirement.code}
                  </span>
                  {node.requirement.title}
                </span>
                <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">
                  {node.totalImplementingSubtasks} subtask
                </span>
              </li>
            ))}
          </ul>
          <p
            className={`mt-3 text-sm font-semibold ${
              uncovered === 0
                ? 'text-[#3F6212] dark:text-[#B1E743]'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {uncovered === 0
              ? 'Semua requirement punya subtask.'
              : `${uncovered} requirement belum punya subtask.`}
          </p>
        </>
      ) : (
        <p className="text-sm text-stone-500 dark:text-stone-400">Belum ada requirement tertaut.</p>
      )}
      {/* Apply belongs to the Feature Spec flow only (ADR-036); never offer a dead button here. */}
      <p className="mt-4 border-t border-stone-100 pt-3 text-xs leading-5 text-stone-500 dark:border-stone-800 dark:text-stone-400">
        {specApplied
          ? canEdit
            ? 'Feature ini sudah diterapkan dari Plan → PRD → Task. Ubah subtask lewat Kelola.'
            : 'Feature ini sudah diterapkan dari Plan → PRD → Task. Subtask diubah oleh Product Owner atau Admin.'
          : 'Feature ini dikelola langsung lewat subtask. Apply hanya tersedia untuk Feature yang dibuat lewat Buat Feature (Plan → PRD → Task).'}
      </p>
    </RailCard>
  );
};
