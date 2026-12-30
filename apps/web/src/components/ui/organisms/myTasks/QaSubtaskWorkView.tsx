import React, { useMemo, useState } from 'react';
import { Gauge, Tag, Wrench } from 'lucide-react';
import type {
  ParentTaskDeliveryTrace,
  QaTestCycle,
  Task,
  TaskTestCaseExecution,
  TestResultStatus,
} from '@qlick/contracts';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Checkbox } from '../../atoms/Checkbox';
import { ProgressBar } from '../../atoms/ProgressBar';
import { Skeleton } from '../../atoms/Skeleton';
import {
  ClickUpPropertiesGrid,
  type ClickUpPropertyItem,
} from '../taskDetail/ClickUpPropertiesGrid';
import { buildSubtaskBasePropertyItems } from './subtaskPropertyItems';
import { ExpandableSpecSection } from '../taskDetail/ExpandableSpecSection';
import { SubtaskHeaderBar } from '../taskDetail/SubtaskHeaderBar';
import {
  formatDateRange,
  getAreaLabel,
  getInitials,
  TASK_EFFORT_LABELS,
} from '../../../../lib/utils/featureDisplay';

const cardClass =
  'rounded-xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-[#1C1A19]';

const STATUS_LABELS: Record<string, string> = {
  todo: 'Belum diuji',
  in_progress: 'Sedang diuji',
  changes_requested: 'Sedang diuji',
  in_review: 'Menunggu review',
  done: 'Selesai',
  canceled: 'Dibatalkan',
};

const RESULT_LABELS: Record<TestResultStatus, string> = {
  passed: 'Lulus',
  failed: 'Gagal',
  blocked: 'Terblokir',
  skipped: 'Dilewati',
};

const passClass =
  'border-[#D5EAA6] bg-[#F1F9DC] text-[#3F6212] hover:bg-[#E6F3C2] dark:border-[#3A4A1B] dark:bg-[#253014] dark:text-[#B1E743]';
const failClass =
  'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-950';
const neutralClass =
  'border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200';

export interface QaHandoff {
  senderName: string;
  senderArea: string;
  /** ISO waktu subtask pelaksana masuk ke review QA. */
  at: string;
  /** Komentar terbaru pelaksana setelah waktu kirim; kosong bila tidak ada. */
  message: string | null;
}

export interface QaSubtaskWorkViewProps {
  subtask: Task;
  parentTask: Task | null;
  trace: ParentTaskDeliveryTrace | null;
  executions: TaskTestCaseExecution[];
  /** Kode AC tiap Test Case. Tidak ada kuncinya = belum diketahui; daftar kosong = belum ada AC. */
  acCodesByCase: Record<string, string[]>;
  /** `loading`/`error`: daftar belum diketahui, jadi jangan tertulis "Belum ada Test Case". */
  testCasesState?: 'loading' | 'error' | 'ready';
  cycle: QaTestCycle | null;
  cycleCount: number;
  assigneeName?: string;
  developerNames: string[];
  handoff: QaHandoff | null;
  /** Selain QA yang ditugaskan hanya melihat. */
  canExecute: boolean;
  /** Kenapa pengguna ini hanya melihat (bukan QA yang ditugaskan); tombol tidak hilang diam-diam. */
  readOnlyReason?: string | null;
  /** Pemberitahuan kesiapan Feature (mis. Brief belum disetujui + Ingatkan PO, UXP-3). */
  readinessNotice?: React.ReactNode;
  /** Tahap Siapkan: Developer belum selesai, jadi Lulus/Gagal dinonaktifkan (AC-3.15). */
  preparing?: { ready: number; total: number; scope?: 'requirement' | 'feature' } | null;
  onBack: () => void;
  backLabel?: string;
  onOpenFeature: () => void;
  onOpenActivity: () => void;
  onOpenRun: (testCaseId: string, hasil?: 'passed' | 'failed') => void;
  onAddTestCase: () => void;
  /** Hanya Test Case yang belum pernah dijalankan dan boleh dihapus pengguna ini. */
  canDeleteTestCase?: (execution: TaskTestCaseExecution) => boolean;
  onDeleteTestCase?: (execution: TaskTestCaseExecution) => void;
  /** Hanya QA yang ditugaskan: ubah definisi Test Case (judul, langkah, hasil diharapkan). */
  canEditTestCase?: (execution: TaskTestCaseExecution) => boolean;
  onEditTestCase?: (execution: TaskTestCaseExecution) => void;
  /** Hanya QA yang ditugaskan: Test Case berstatus draf boleh diaktifkan agar bisa dijalankan. */
  canActivateTestCase?: (execution: TaskTestCaseExecution) => boolean;
  onActivateTestCase?: (execution: TaskTestCaseExecution) => void;
  activatingTestCaseId?: string | null;
  /** Impor Test Case dari spreadsheet (CSV, JSON, Excel); hanya untuk QA yang ditugaskan. */
  onImportSpreadsheet?: () => void;
  /** Panel Persetujuan QA (hanya QA); ditampilkan di bawah daftar Test Case. */
  signOffSlot?: React.ReactNode;
  /**
   * E2E-SDLC-FLOW P5: every Test Case passed with evidence and no Bug waits for retest, so QA can
   * close its QA subtask; QA Sign-off needs the subtask done.
   */
  completeExecution?: {
    onComplete: () => void;
    isBusy: boolean;
    /** Developer subtasks still in review: QA approves them before closing its QA subtask. */
    pendingReviews: Array<{ id: string; title: string; assigneeName?: string }>;
    onApprove: (subtaskId: string) => void;
    approvingId: string | null;
  } | null;
}

function formatHandoffTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const day = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  const time = date
    .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
    .replace(':', '.');
  return `${day} ${time}`;
}

function formatDueDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

/**
 * Halaman kerjaan QA (desain 08 "Detail kerjaan · QA"): pesan serah-terima, Test Case per
 * Requirement dengan Lulus/Gagal di baris, dan panel status. Lulus/Gagal membuka halaman jalankan
 * karena hasil butuh bukti dan hasil aktual (AC-3.2).
 */
export const QaSubtaskWorkView: React.FC<QaSubtaskWorkViewProps> = ({
  subtask,
  parentTask,
  trace,
  executions,
  acCodesByCase,
  testCasesState = 'ready',
  cycle,
  cycleCount,
  assigneeName,
  developerNames,
  handoff,
  canExecute,
  readOnlyReason = null,
  readinessNotice = null,
  preparing = null,
  onBack,
  backLabel = 'Tugas Saya',
  onOpenFeature,
  onOpenActivity,
  onOpenRun,
  onAddTestCase,
  canDeleteTestCase,
  onDeleteTestCase,
  canEditTestCase,
  onEditTestCase,
  canActivateTestCase,
  onActivateTestCase,
  activatingTestCaseId,
  onImportSpreadsheet,
  signOffSlot,
  completeExecution = null,
}) => {
  const requirementNodes = useMemo(
    () =>
      (trace?.requirements ?? []).filter((node) =>
        node.implementingSubtasks.some((item) => item.id === subtask.id),
      ),
    [trace, subtask.id],
  );

  // Nomor TC mengikuti urutan pembuatan di subtask ini (TC-01, TC-02, ...).
  const numbered = useMemo(
    () =>
      [...executions]
        .sort((a, b) => a.testCase.createdAt.localeCompare(b.testCase.createdAt))
        .map((execution, index) => ({
          execution,
          code: `TC-${String(index + 1).padStart(2, '0')}`,
        })),
    [executions],
  );

  // QA-012: QA can narrow the list to Test Cases flagged as covering a critical risk.
  const [onlyCriticalRisk, setOnlyCriticalRisk] = useState(false);
  const criticalRiskCount = numbered.filter((item) => item.execution.testCase.criticalRisk).length;
  const visible = useMemo(
    () =>
      onlyCriticalRisk ? numbered.filter((item) => item.execution.testCase.criticalRisk) : numbered,
    [numbered, onlyCriticalRisk],
  );

  const groups = useMemo(() => {
    const knownIds = new Set(requirementNodes.map((node) => node.requirement.id));
    const result = requirementNodes.map((node) => ({
      key: node.requirement.id,
      code: node.requirement.code,
      items: visible.filter((item) =>
        item.execution.testCase.requirementIds.includes(node.requirement.id),
      ),
    }));
    const orphans = visible.filter(
      (item) => !item.execution.testCase.requirementIds.some((id) => knownIds.has(id)),
    );
    if (orphans.length > 0) result.push({ key: 'lain', code: '', items: orphans });
    return result.length > 0 ? result : [{ key: 'semua', code: '', items: visible }];
  }, [visible, requirementNodes]);

  const area = getAreaLabel(subtask.deliveryArea);
  const requirementCodes = requirementNodes.map((node) => node.requirement.code);
  const acCount = requirementNodes.reduce((sum, node) => sum + node.acceptanceCriteria.length, 0);
  const due = formatDueDate(subtask.dueDate);
  const scheduleRange = formatDateRange(subtask.startDate, subtask.dueDate);
  const featureHeading = parentTask?.title ?? '';

  const qaPropertyItems: ClickUpPropertyItem[] = useMemo(
    () => [
      ...buildSubtaskBasePropertyItems({
        statusLabel: STATUS_LABELS[subtask.status] ?? subtask.status,
        statusVariant: subtask.status === 'done' ? 'passed' : 'info',
        assigneeLabel: 'PIC QA',
        assigneeName,
        scheduleRange,
        priority: subtask.priority,
        priorityEmptyWhenMissing: true,
        area,
      }),
      {
        id: 'developers',
        label: 'Developer',
        icon: <Wrench className="h-3.5 w-3.5" />,
        value: developerNames.length > 0 ? developerNames.join(', ') : '—',
        isEmpty: developerNames.length === 0,
      },
      {
        id: 'requirement',
        label: 'Requirement',
        icon: <Tag className="h-3.5 w-3.5" />,
        value:
          requirementCodes.length > 0 ? (
            <span className="font-semibold text-[#3F6212] dark:text-[#B1E743]">
              {requirementCodes.join(', ')} · {acCount} AC
            </span>
          ) : (
            '—'
          ),
        isEmpty: requirementCodes.length === 0,
      },
      {
        id: 'effort',
        label: 'Effort',
        icon: <Gauge className="h-3.5 w-3.5" />,
        value: subtask.effort
          ? (TASK_EFFORT_LABELS[subtask.effort] ?? subtask.effort.toUpperCase())
          : '—',
        isEmpty: !subtask.effort,
      },
    ],
    [
      acCount,
      area,
      assigneeName,
      developerNames,
      requirementCodes,
      scheduleRange,
      subtask.effort,
      subtask.priority,
      subtask.status,
    ],
  );

  const executionStats = useMemo(() => {
    let passed = 0;
    let failed = 0;
    let blocked = 0;
    let untested = 0;
    for (const item of numbered) {
      const status = item.execution.latestRun?.result?.status;
      if (status === 'passed') passed += 1;
      else if (status === 'failed') failed += 1;
      else if (status === 'blocked') blocked += 1;
      else if (!status) untested += 1;
    }
    const total = numbered.length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    return { total, passed, failed, blocked, untested, passRate };
  }, [numbered]);

  return (
    <article aria-label={`Kerjaan QA ${subtask.title}`} className="mx-auto w-full max-w-5xl">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="px-2 text-sm font-medium text-stone-700 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
        >
          <span aria-hidden="true">‹</span>
          {backLabel}
        </Button>
        <Button variant="outline" size="sm" onClick={onOpenActivity}>
          Aktivitas
        </Button>
      </div>

      <header className="mb-5 space-y-2.5">
        <SubtaskHeaderBar
          taskId={subtask.id}
          kindLabel="Uji subtask"
          areaLabel={area}
          parentTitle={parentTask ? featureHeading : null}
          parentPrefix="Bagian dari"
          onOpenParent={parentTask ? onOpenFeature : undefined}
        />
        <h1 className="break-words text-[28px] font-bold leading-9 tracking-tight text-stone-900 dark:text-stone-100">
          {subtask.title}
        </h1>
        {(requirementCodes.length > 0 || developerNames.length > 0 || due) && (
          <p className="text-[13px] text-stone-600 dark:text-stone-400">
            {[
              requirementCodes.length > 0 ? requirementCodes.join(', ') : null,
              developerNames.length > 0 ? `dikerjakan ${developerNames.join(', ')}` : null,
              due ? `uji sebelum ${due}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </header>

      {!canExecute && readOnlyReason && (
        <section
          aria-label="Mode baca"
          role="status"
          className="mb-5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
        >
          <p className="font-semibold">Hanya melihat</p>
          <p>{readOnlyReason}</p>
        </section>
      )}

      {readinessNotice}

      {preparing && (
        <section
          aria-label="Tahap Siapkan Test Case"
          className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100"
        >
          <p className="font-semibold">Siapkan Test Case</p>
          <p>
            Menunggu Developer: {preparing.ready} dari {preparing.total} subtask Developer
            {preparing.scope === 'requirement' ? ' untuk requirement subtask QA ini' : ''} siap
            diuji. Anda dapat menambah, mengimpor, dan mengaktifkan Test Case sekarang; Lulus dan
            Gagal aktif setelah subtask Developer itu dikirim ke QA.
          </p>
        </section>
      )}

      {handoff && (
        <section
          aria-label="Pesan serah-terima"
          className={`${cardClass} mb-5 flex items-start gap-3 px-4 py-3.5`}
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-200 text-[10px] font-bold text-stone-700 dark:bg-stone-700 dark:text-stone-200"
          >
            {getInitials(handoff.senderName)}
          </span>
          <div className="min-w-0 text-sm">
            <p className="text-stone-900 dark:text-stone-100">
              <span className="font-semibold">
                {handoff.senderName}
                {handoff.senderArea && handoff.senderArea !== '—'
                  ? ` (${handoff.senderArea})`
                  : ''}{' '}
                mengirim ke QA
              </span>
              <span className="text-stone-500 dark:text-stone-400">
                {' '}
                · {formatHandoffTime(handoff.at)}
              </span>
            </p>
            {handoff.message && (
              <p className="mt-0.5 break-words text-stone-700 dark:text-stone-300">
                {handoff.message}
              </p>
            )}
          </div>
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-5">
          <ClickUpPropertiesGrid ariaLabel="Info subtask QA" items={qaPropertyItems} />
          {subtask.description?.trim() && (
            <ExpandableSpecSection
              id="qa-subtask-spec"
              title="Instruksi & Cakupan Pengujian"
              content={subtask.description}
            />
          )}
          {executionStats.total > 0 && (
            <section
              aria-label="Ringkasan progres pengujian"
              className={`${cardClass} space-y-3 px-5 py-4`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                  Progres Test Case
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={executionStats.passed > 0 ? 'passed' : 'neutral'} size="sm">
                    {executionStats.passed} Lulus
                  </Badge>
                  {executionStats.failed > 0 && (
                    <Badge variant="blocked" size="sm">
                      {executionStats.failed} Gagal
                    </Badge>
                  )}
                  {executionStats.blocked > 0 && (
                    <Badge variant="review" size="sm">
                      {executionStats.blocked} Terblokir
                    </Badge>
                  )}
                  <Badge variant="neutral" size="sm">
                    {executionStats.untested} Belum diuji
                  </Badge>
                </div>
              </div>
              <ProgressBar
                value={executionStats.passed}
                max={executionStats.total}
                label={`${executionStats.passed} dari ${executionStats.total} lulus`}
                size="sm"
                variant={executionStats.failed > 0 ? 'amber' : 'emerald'}
              />
              <Checkbox
                id="qa-only-critical-risk"
                label={`Hanya risiko kritis (${criticalRiskCount})`}
                checked={onlyCriticalRisk}
                onChange={(event) => setOnlyCriticalRisk(event.target.checked)}
              />
            </section>
          )}
          {onImportSpreadsheet && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-stone-300 px-5 py-3 dark:border-stone-700">
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Test Case sudah ada di spreadsheet (CSV atau Excel)?
              </p>
              <Button variant="outline" size="sm" onClick={onImportSpreadsheet}>
                Impor spreadsheet
              </Button>
            </div>
          )}
          {testCasesState === 'loading' && (
            <div
              role="status"
              aria-label="Memuat Test Case"
              className={`${cardClass} space-y-3 p-5`}
            >
              <Skeleton className="h-5 w-48 rounded-lg" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          )}
          {(testCasesState === 'ready' ? groups : []).map((group) => {
            const tested = group.items.filter((item) => item.execution.latestRun?.result).length;
            return (
              <section
                key={group.key}
                aria-label={group.code ? `Test Case untuk ${group.code}` : 'Test Case'}
                className={cardClass}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 px-5 py-4 dark:border-stone-800">
                  <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    {group.code ? `Test Case untuk ${group.code}` : 'Test Case'}
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="text-[13px] text-stone-500 dark:text-stone-400">
                      {tested} dari {group.items.length} diuji
                    </span>
                    {canExecute && (
                      <Button variant="outline" size="sm" onClick={onAddTestCase}>
                        + Test Case
                      </Button>
                    )}
                  </div>
                </div>
                {group.items.length === 0 ? (
                  <p className="px-5 py-5 text-sm text-stone-500 dark:text-stone-400">
                    Belum ada Test Case untuk requirement ini.
                  </p>
                ) : (
                  <ul>
                    {group.items.map(({ execution, code }) => {
                      const result = execution.latestRun?.result ?? null;
                      const acCodes = acCodesByCase[execution.testCase.id] ?? [];
                      const isActive = execution.testCase.status === 'active';
                      // An active Test Case without AC leaves the release gate uncovered.
                      const needsCriteria =
                        !isActive && acCodesByCase[execution.testCase.id]?.length === 0;
                      return (
                        <li
                          key={execution.testCase.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 px-5 py-4 last:border-b-0 dark:border-stone-800"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                              <span>
                                {code}
                                {acCodes.length > 0 && ` · ${acCodes.join(', ')}`}
                              </span>
                              {execution.testCase.criticalRisk && (
                                <Badge variant="blocked" size="sm">
                                  Risiko kritis
                                </Badge>
                              )}
                            </p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => onOpenRun(execution.testCase.id)}
                              className="!min-h-0 h-auto mt-0.5 justify-start px-0 py-0 break-words text-left text-sm font-medium text-stone-900 underline underline-offset-2 hover:bg-transparent hover:text-stone-700 dark:text-stone-100 dark:hover:text-stone-300"
                            >
                              {execution.testCase.title}
                            </Button>
                            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                              {isActive
                                ? 'Buka untuk cara uji dan tautan bukti'
                                : needsCriteria
                                  ? `Belum aktif. ${canExecute ? 'Pilih AC yang diuji lewat Ubah sebelum mengaktifkan.' : 'AC yang diuji belum dipilih.'}`
                                  : 'Belum aktif — belum bisa dijalankan'}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {!isActive &&
                              onActivateTestCase &&
                              canActivateTestCase?.(execution) && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => onActivateTestCase(execution)}
                                  disabled={
                                    needsCriteria || activatingTestCaseId === execution.testCase.id
                                  }
                                  aria-label={`Aktifkan Test Case ${execution.testCase.title}`}
                                  className="!min-h-0 rounded-lg px-3 py-1.5 text-[13px]"
                                >
                                  {activatingTestCaseId === execution.testCase.id
                                    ? 'Mengaktifkan...'
                                    : 'Aktifkan'}
                                </Button>
                              )}
                            {onEditTestCase && canEditTestCase?.(execution) && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => onEditTestCase(execution)}
                                aria-label={`Ubah Test Case ${execution.testCase.title}`}
                                className="!min-h-0 rounded-lg px-2 py-1.5 text-[13px] font-normal text-stone-500 underline underline-offset-2 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                              >
                                Ubah
                              </Button>
                            )}
                            {onDeleteTestCase && canDeleteTestCase?.(execution) && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => onDeleteTestCase(execution)}
                                aria-label={`Hapus Test Case ${execution.testCase.title}`}
                                className="!min-h-0 rounded-lg px-2 py-1.5 text-[13px] font-normal text-stone-500 underline underline-offset-2 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400"
                              >
                                Hapus
                              </Button>
                            )}
                            {isActive && (
                              <>
                                {result ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => onOpenRun(execution.testCase.id)}
                                    className={`!min-h-0 rounded-lg px-3 py-1.5 text-[13px] ${
                                      result.status === 'passed'
                                        ? passClass
                                        : result.status === 'failed'
                                          ? failClass
                                          : neutralClass
                                    }`}
                                  >
                                    {RESULT_LABELS[result.status]}
                                  </Button>
                                ) : (
                                  <>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => onOpenRun(execution.testCase.id, 'passed')}
                                      disabled={Boolean(preparing)}
                                      title={preparing ? 'Menunggu Developer selesai' : undefined}
                                      className={`!min-h-0 rounded-lg px-3 py-1.5 text-[13px] ${passClass}`}
                                    >
                                      Lulus
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => onOpenRun(execution.testCase.id, 'failed')}
                                      disabled={Boolean(preparing)}
                                      title={preparing ? 'Menunggu Developer selesai' : undefined}
                                      className={`!min-h-0 rounded-lg px-3 py-1.5 text-[13px] ${failClass}`}
                                    >
                                      Gagal
                                    </Button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
          {completeExecution && (
            <section
              aria-label="Selesaikan eksekusi QA"
              className={`${cardClass} space-y-3 px-5 py-4`}
            >
              <p className="text-sm text-stone-700 dark:text-stone-300">
                Semua Test Case lulus dengan bukti dan tidak ada Bug yang menunggu retest.
                {completeExecution.pendingReviews.length > 0
                  ? ' Setujui pekerjaan Developer yang sudah Anda uji, lalu selesaikan subtask QA ini.'
                  : ' Selesaikan subtask QA ini, lalu catat Persetujuan QA.'}
              </p>
              {completeExecution.pendingReviews.length > 0 && (
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {completeExecution.pendingReviews.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <span className="text-sm text-stone-900 dark:text-stone-100">
                        {item.title}
                        {item.assigneeName ? (
                          <span className="text-stone-500 dark:text-stone-400">
                            {` · ${item.assigneeName}`}
                          </span>
                        ) : null}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Setujui ${item.title}`}
                        isLoading={completeExecution.approvingId === item.id}
                        disabled={completeExecution.approvingId !== null}
                        onClick={() => completeExecution.onApprove(item.id)}
                      >
                        Setujui
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={completeExecution.isBusy}
                  disabled={completeExecution.approvingId !== null}
                  onClick={completeExecution.onComplete}
                >
                  {/* E2E-SDLC-FLOW P7 (AC-15): satu klik, satu transaksi di server. */}
                  {completeExecution.pendingReviews.length > 0
                    ? 'Setujui semua & selesaikan eksekusi'
                    : 'Selesaikan Eksekusi QA'}
                </Button>
              </div>
            </section>
          )}
          {signOffSlot && (
            <section
              aria-label="Persetujuan QA"
              className="rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-[#1C1A19]"
            >
              {signOffSlot}
            </section>
          )}
        </div>

        <aside aria-label="Status uji" className="flex flex-col gap-3 lg:sticky lg:top-24">
          <dl
            className={`${cardClass} grid grid-cols-[88px_1fr] gap-x-3 gap-y-3 px-5 py-4 text-sm`}
          >
            <dt className="text-stone-500 dark:text-stone-400">Status</dt>
            <dd className="font-semibold text-stone-900 dark:text-stone-100">
              {STATUS_LABELS[subtask.status] ?? subtask.status}
            </dd>
            <dt className="text-stone-500 dark:text-stone-400">Developer</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {developerNames.length > 0 ? developerNames.join(', ') : '—'}
            </dd>
            <dt className="text-stone-500 dark:text-stone-400">Requirement</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {requirementCodes.length > 0 ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onOpenFeature}
                    className="!min-h-0 h-auto px-0 py-0 font-semibold text-[#3F6212] underline underline-offset-2 hover:bg-transparent dark:text-[#B1E743]"
                  >
                    {requirementCodes.join(', ')}
                  </Button>
                  {` · ${acCount} AC`}
                </>
              ) : (
                '—'
              )}
            </dd>
            <dt className="text-stone-500 dark:text-stone-400">Lingkungan</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {cycle ? `${cycle.environment} · ${cycle.build}` : '—'}
            </dd>
            <dt className="text-stone-500 dark:text-stone-400">Siklus uji</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {cycle ? `Ke-${cycleCount}` : 'Belum dimulai'}
            </dd>
          </dl>
          {canExecute && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onAddTestCase}
              className="!min-h-0 h-auto self-start px-0 py-0 text-sm font-normal text-stone-900 underline underline-offset-2 hover:bg-transparent hover:text-stone-600 dark:text-stone-100 dark:hover:text-stone-300"
            >
              Tambah Test Case untuk AC ini
            </Button>
          )}
        </aside>
      </div>
    </article>
  );
};
