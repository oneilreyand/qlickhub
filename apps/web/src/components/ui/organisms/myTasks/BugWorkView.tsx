import React, { useState } from 'react';
import type {
  BugRetestHistory,
  BugScope,
  BugStatus,
  BugWithContext,
  TestResultEvidenceLink,
} from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Button } from '../../atoms/Button';
import { FormattedText } from '../../molecules/FormattedText';
import { Input } from '../../atoms/Input';
import { Textarea } from '../../atoms/Textarea';
import { BugScopeSelect } from '../../molecules/BugScopeSelect';
import { EvidenceCard } from '../../molecules/EvidenceCard';
import { EvidencePreviewModal } from '../EvidencePreviewModal';
import {
  BUG_ENVIRONMENT_LABELS,
  BUG_SEVERITY_LABELS,
  bugScopeLabel,
  BUG_STATUS_LABELS,
  TICKET_CHANNEL_LABELS,
} from '../../../../lib/utils/bugLabels';
import { TaskDetailPageFrame } from '../taskDetail/TaskDetailPageFrame';

const cardClass =
  'rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-[#1C1A19]';
const cardTitleClass = 'text-base font-bold text-stone-900 dark:text-stone-100';

// DEV-FLOW-HANDOFF-UI: tiap tahap menyebut pelakunya, sama seperti halaman subtask Developer.
const FLOW: Array<{ label: string; actor: string; statuses: BugStatus[] }> = [
  { label: 'Terbuka', actor: 'Developer', statuses: ['open', 'reopened'] },
  { label: 'Dikerjakan', actor: 'Developer', statuses: ['in_progress'] },
  { label: 'Menunggu retest', actor: 'QA menguji ulang', statuses: ['resolved'] },
  { label: 'Terverifikasi', actor: 'disetujui QA', statuses: ['verified'] },
];

const RESULT_LABELS: Record<string, string> = {
  passed: 'Lulus',
  failed: 'Gagal',
  blocked: 'Terblokir',
  skipped: 'Dilewati',
};

export interface BugResolveValues {
  candidateFingerprint: string;
  resolutionNotes: string;
  evidenceUrl: string;
  evidenceLabel: string;
}

export interface BugWorkViewProps {
  bug: BugWithContext;
  history: BugRetestHistory | null;
  reporterName?: string;
  /** Developer yang ditugaskan: boleh mulai dan mengirim perbaikan. */
  canFix: boolean;
  /** QA: boleh memulai retest saat Bug menunggu retest. */
  canRetest: boolean;
  /** Mengapa Bug berstatus Menunggu retest belum bisa di-retest dari halaman ini. */
  retestUnavailableReason?: string | null;
  /** QA/Owner/Admin: boleh membuka kembali Bug yang sudah Terverifikasi. */
  canReopen?: boolean;
  /** Alasan QA saat membuka kembali Bug yang sudah terverifikasi (untuk Developer). */
  reopenReason?: string | null;
  isBusy: boolean;
  error?: string | null;
  onBack: () => void;
  backLabel?: string;
  onOpenFeature: () => void;
  onStart: () => void;
  onResolve: (values: BugResolveValues) => Promise<void>;
  onStartRetest: () => void;
  onReopen?: (reason: string) => Promise<void>;
  /** QA/Owner/Admin (QA-012): set the release scope; omitted = read-only. */
  onSetScope?: (scope: BugScope) => Promise<void>;
  /** Panel triase, selebar halaman di atas isi Bug. */
  triagePanel?: React.ReactNode;
  /** Tindak lanjut bug produksi: sejajar dengan riwayat; tanpa ini riwayat tetap di kolom kiri. */
  followUpPanel?: React.ReactNode;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Halaman kerja Bug (pola yang sama dengan halaman kerja subtask): yang rusak, asal temuan QA
 * dengan bukti, panel kirim perbaikan untuk Developer, mulai retest untuk QA, dan riwayat siklus.
 */
export const BugWorkView: React.FC<BugWorkViewProps> = ({
  bug,
  history,
  reporterName,
  canFix,
  canRetest,
  retestUnavailableReason,
  canReopen = false,
  reopenReason,
  isBusy,
  error,
  onBack,
  backLabel = 'Tugas Saya',
  onOpenFeature,
  onStart,
  onResolve,
  onStartRetest,
  onReopen,
  onSetScope,
  triagePanel,
  followUpPanel,
}) => {
  const [isResolving, setIsResolving] = useState(false);
  const [values, setValues] = useState<BugResolveValues>({
    candidateFingerprint: '',
    resolutionNotes: '',
    evidenceUrl: '',
    evidenceLabel: '',
  });
  const [preview, setPreview] = useState<TestResultEvidenceLink | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isReopening, setIsReopening] = useState(false);
  const [reopenText, setReopenText] = useState('');
  const [isReopenSending, setIsReopenSending] = useState(false);

  const currentIndex = Math.max(
    0,
    FLOW.findIndex((step) => step.statuses.includes(bug.status)),
  );
  const canStart = canFix && (bug.status === 'open' || bug.status === 'reopened');
  const canSend = canFix && bug.status === 'in_progress';
  const canStartRetest = canRetest && bug.status === 'resolved';
  const canReopenNow = canReopen && Boolean(onReopen) && bug.status === 'verified';
  const sendBlocker = !values.candidateFingerprint.trim()
    ? 'Isi kandidat perbaikan (mis. commit:a1b2c3d).'
    : !values.resolutionNotes.trim()
      ? 'Tulis catatan resolusi.'
      : null;

  const meta = [
    `Bagian dari ${bug.featureTask.title}`,
    bug.requirement?.code,
    BUG_ENVIRONMENT_LABELS[bug.environment],
    bug.assignee?.name ?? 'Belum ditugaskan',
  ]
    .filter(Boolean)
    .join(' · ');

  const origin = bug.originatingTestResult;
  const originCase = bug.originatingTestCase;
  const triageLinks = bug.bugEvidenceLinks.filter((link) => link.evidenceStage !== 'resolution');
  const originLinks = origin?.evidenceLinks ?? [];

  const submitReopen = async () => {
    if (!onReopen) return;
    setIsReopenSending(true);
    try {
      await onReopen(reopenText.trim());
      setIsReopening(false);
      setReopenText('');
    } finally {
      setIsReopenSending(false);
    }
  };

  const submit = async () => {
    setIsSending(true);
    try {
      await onResolve(values);
      setIsResolving(false);
    } finally {
      setIsSending(false);
    }
  };

  const historyCard = (
    <section aria-labelledby="bug-history" className={`${cardClass} space-y-3 p-5`}>
      <h2 id="bug-history" className={cardTitleClass}>
        Riwayat perbaikan dan retest
      </h2>
      {!history || history.cycles.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400">
          Belum ada perbaikan yang dikirim.
        </p>
      ) : (
        history.cycles.map((cycle) => (
          <article
            key={cycle.resolutionEvent.id}
            className="space-y-1.5 rounded-xl border border-stone-200 p-3 dark:border-stone-800"
          >
            <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              Siklus perbaikan #{cycle.sequence}
            </p>
            <p className="text-sm text-stone-800 dark:text-stone-200">
              {cycle.resolutionEvent.resolutionNotes}
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Kandidat: {cycle.resolutionEvent.candidateFingerprint}
            </p>
            {cycle.evidenceLinks.map((link) => (
              <EvidenceCard key={link.id} link={link} onPreview={setPreview} />
            ))}
            <p className="text-xs text-stone-700 dark:text-stone-300">
              {cycle.retestAttempt
                ? `Retest: ${
                    cycle.retestAttempt.outcome === 'verified' ? 'terverifikasi' : 'dibuka kembali'
                  }${
                    cycle.retestAttempt.result?.actualResult
                      ? ` — ${cycle.retestAttempt.result.actualResult}`
                      : ''
                  }`
                : 'Retest: belum dilakukan'}
            </p>
          </article>
        ))
      )}
    </section>
  );

  return (
    <TaskDetailPageFrame
      title={bug.title}
      eyebrow={`PERBAIKAN BUG · ${BUG_SEVERITY_LABELS[bug.severity].toUpperCase()}`}
      meta={meta}
      onClose={onBack}
      backLabel={backLabel}
      headerActions={
        <Button variant="outline" size="sm" onClick={onOpenFeature}>
          Buka Feature
        </Button>
      }
    >
      {triagePanel && <div className="mb-4">{triagePanel}</div>}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <ol aria-label="Status Bug" className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {FLOW.map((step, index) => {
            const isCurrent = index === currentIndex;
            const isPast = index < currentIndex;
            return (
              <li key={step.label} className="min-w-[8.5rem] flex-1">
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
                  <span className="block">{step.label}</span>
                  <span
                    className={`block text-xs font-normal ${
                      isCurrent
                        ? 'text-stone-300 dark:text-[#141413]/80'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {step.actor}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
        {(canStart || canSend || canStartRetest || (canReopenNow && !isReopening)) && (
          <div className="flex flex-col items-end gap-1.5 max-sm:w-full max-sm:items-stretch">
            {canStart && (
              <Button variant="primary" isLoading={isBusy} onClick={onStart}>
                Mulai dikerjakan
              </Button>
            )}
            {canSend && !isResolving && (
              <Button variant="primary" onClick={() => setIsResolving(true)}>
                Kirim ke QA
              </Button>
            )}
            {canStartRetest && (
              <Button variant="primary" isLoading={isBusy} onClick={onStartRetest}>
                Mulai retest
              </Button>
            )}
            {canReopenNow && !isReopening && (
              <Button variant="outline" onClick={() => setIsReopening(true)}>
                Buka kembali
              </Button>
            )}
          </div>
        )}
      </div>

      {bug.status === 'reopened' && (
        <div className="mb-4">
          <Alert tone="warning">
            {reopenReason
              ? `QA membuka kembali Bug ini setelah terverifikasi. Alasan: ${reopenReason}`
              : 'Bug dibuka kembali setelah retest QA gagal. Lihat riwayat di bawah sebelum memperbaiki.'}
          </Alert>
        </div>
      )}
      {bug.status === 'resolved' && retestUnavailableReason && (
        <div className="mb-4">
          <Alert tone="warning">{retestUnavailableReason}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-4">
          {isReopening && canReopenNow && (
            <section
              aria-labelledby="bug-reopen"
              className={`${cardClass} space-y-3 border-2 border-stone-900 p-5 dark:border-stone-200`}
            >
              <h2 id="bug-reopen" className={cardTitleClass}>
                Buka kembali Bug
              </h2>
              <Textarea
                id="bug-reopen-reason"
                label="Alasan dibuka kembali"
                rows={4}
                value={reopenText}
                onChange={(event) => setReopenText(event.target.value)}
                placeholder="Apa yang masih terlihat setelah Bug terverifikasi, dan di build mana."
              />
              {!reopenText.trim() && (
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  Tulis alasan agar Developer tahu apa yang muncul lagi.
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  variant="primary"
                  isLoading={isReopenSending}
                  disabled={!reopenText.trim()}
                  onClick={() => void submitReopen()}
                >
                  Buka kembali Bug
                </Button>
                <Button variant="outline" onClick={() => setIsReopening(false)}>
                  Batal
                </Button>
              </div>
            </section>
          )}

          {isResolving && canSend && (
            <section
              aria-labelledby="bug-resolve"
              className={`${cardClass} space-y-3 border-2 border-stone-900 p-5 dark:border-stone-200`}
            >
              <h2 id="bug-resolve" className={cardTitleClass}>
                Kirim perbaikan ke QA
              </h2>
              <Input
                id="bug-candidate"
                label="Kandidat perbaikan"
                value={values.candidateFingerprint}
                onChange={(event) =>
                  setValues((prev) => ({ ...prev, candidateFingerprint: event.target.value }))
                }
                placeholder="commit:a1b2c3d atau deployment:stg-482"
              />
              <Textarea
                id="bug-notes"
                label="Catatan resolusi"
                rows={4}
                value={values.resolutionNotes}
                onChange={(event) =>
                  setValues((prev) => ({ ...prev, resolutionNotes: event.target.value }))
                }
                placeholder="Apa yang diperbaiki dan bagaimana memeriksanya."
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="bug-evidence-url"
                  label="Tautan bukti perbaikan (opsional)"
                  value={values.evidenceUrl}
                  onChange={(event) =>
                    setValues((prev) => ({ ...prev, evidenceUrl: event.target.value }))
                  }
                  placeholder="https://"
                />
                <Input
                  id="bug-evidence-label"
                  label="Label bukti (opsional)"
                  value={values.evidenceLabel}
                  onChange={(event) =>
                    setValues((prev) => ({ ...prev, evidenceLabel: event.target.value }))
                  }
                />
              </div>
              {sendBlocker && (
                <p className="text-xs text-stone-600 dark:text-stone-400">{sendBlocker}</p>
              )}
              <div className="flex gap-2">
                <Button
                  variant="primary"
                  isLoading={isSending}
                  disabled={Boolean(sendBlocker)}
                  onClick={() => void submit()}
                >
                  Kirim perbaikan
                </Button>
                <Button variant="outline" onClick={() => setIsResolving(false)}>
                  Batal
                </Button>
              </div>
            </section>
          )}

          <section aria-labelledby="bug-what" className={`${cardClass} p-5`}>
            <h2 id="bug-what" className={`${cardTitleClass} mb-2`}>
              Yang rusak
            </h2>
            <FormattedText
              content={bug.reproductionDetails}
              className="text-sm text-stone-700 dark:text-stone-300"
            />
          </section>

          {bug.tickets && bug.tickets.count > 0 && (
            // USER-TICKETS TK-P2 (AC-3.2): why users complained, without reporter data.
            <section aria-labelledby="bug-tickets" className={`${cardClass} space-y-3 p-5`}>
              <h2 id="bug-tickets" className={cardTitleClass}>
                Keluhan user ({bug.tickets.count} tiket)
              </h2>
              <ul className="space-y-3">
                {bug.tickets.items.map((ticket) => (
                  <li key={ticket.number} className="space-y-1">
                    <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      Tiket #{ticket.number} · {ticket.title}
                      <span className="font-normal text-stone-500 dark:text-stone-400">
                        {' '}
                        · {TICKET_CHANNEL_LABELS[ticket.channel]}
                      </span>
                    </p>
                    <p className="whitespace-pre-wrap text-xs text-stone-700 dark:text-stone-300">
                      {ticket.description}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(origin || triageLinks.length > 0) && (
            <section aria-labelledby="bug-origin" className={`${cardClass} space-y-3 p-5`}>
              <h2 id="bug-origin" className={cardTitleClass}>
                Asal temuan QA
              </h2>
              {originCase?.title && (
                <p className="text-sm text-stone-800 dark:text-stone-200">
                  Test Case: <span className="font-semibold">{originCase.title}</span>
                  {origin
                    ? ` · ${origin.testRun.build} · ${RESULT_LABELS[origin.status] ?? origin.status}`
                    : ''}
                </p>
              )}
              {(originCase?.expectedResult || origin?.actualResult) && (
                <div
                  className={`grid gap-3 ${
                    originCase?.expectedResult && origin?.actualResult ? 'sm:grid-cols-2' : ''
                  }`}
                >
                  {originCase?.expectedResult && (
                    <div className="min-w-0 rounded-xl bg-[#F1F9DC] p-3 dark:bg-[#253014]">
                      <p className="text-xs font-semibold text-[#3F6212] dark:text-[#B1E743]">
                        Hasil yang diharapkan
                      </p>
                      <p className="break-words text-sm text-stone-900 dark:text-stone-100">
                        {originCase.expectedResult}
                      </p>
                    </div>
                  )}
                  {origin?.actualResult && (
                    <div className="min-w-0 rounded-xl bg-stone-100 p-3 dark:bg-stone-800">
                      <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                        Hasil aktual
                      </p>
                      <p className="break-words text-sm text-stone-900 dark:text-stone-100">
                        {origin.actualResult}
                      </p>
                    </div>
                  )}
                </div>
              )}
              {(originLinks.length > 0 || triageLinks.length > 0) && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-stone-600 dark:text-stone-400">Bukti</p>
                  {originLinks.map((link) => (
                    <EvidenceCard key={link.id} link={link} onPreview={setPreview} />
                  ))}
                  {triageLinks.map((link) => (
                    <EvidenceCard
                      key={link.id}
                      link={link}
                      onPreview={(item) => setPreview(item)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {!followUpPanel && historyCard}
        </div>

        {followUpPanel && (
          <div className="grid min-w-0 gap-4 lg:col-span-2 lg:row-start-2 lg:grid-cols-2">
            {followUpPanel}
            {historyCard}
          </div>
        )}

        <aside aria-label="Info Bug" className={`${cardClass} p-5 lg:col-start-2 lg:row-start-1`}>
          <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-2 gap-y-3 text-sm">
            <dt className="text-stone-600 dark:text-stone-400">Status</dt>
            <dd className="font-semibold text-stone-900 dark:text-stone-100">
              {bug.status === 'reopened'
                ? 'Dibuka kembali'
                : bug.status === 'needs_triage' || bug.status === 'rejected'
                  ? BUG_STATUS_LABELS[bug.status]
                  : FLOW[currentIndex].label}
            </dd>
            <dt className="text-stone-600 dark:text-stone-400">Assignee</dt>
            <dd>{bug.assignee?.name ?? 'Belum ditugaskan'}</dd>
            <dt className="text-stone-600 dark:text-stone-400">Tingkat</dt>
            <dd>{BUG_SEVERITY_LABELS[bug.severity]}</dd>
            <dt className="text-stone-600 dark:text-stone-400">Scope</dt>
            <dd>
              {onSetScope ? (
                <BugScopeSelect
                  id="bug-work-scope"
                  label=""
                  value={bug.scope ?? ''}
                  disabled={isBusy}
                  onChange={(value) => {
                    if (value) void onSetScope(value).catch(() => undefined);
                  }}
                />
              ) : (
                bugScopeLabel(bug.scope)
              )}
            </dd>
            <dt className="text-stone-600 dark:text-stone-400">Requirement</dt>
            <dd className="font-semibold text-[#3F6212] dark:text-[#B1E743]">
              {bug.requirement?.code ?? 'Belum dipilih'}
            </dd>
            <dt className="text-stone-600 dark:text-stone-400">Lingkungan</dt>
            <dd>{BUG_ENVIRONMENT_LABELS[bug.environment]}</dd>
            <dt className="text-stone-600 dark:text-stone-400">Dilaporkan</dt>
            <dd>
              {reporterName ? `${reporterName} · ` : ''}
              {formatDate(bug.createdAt)}
            </dd>
          </dl>
          <button
            type="button"
            onClick={onOpenFeature}
            className="mt-4 text-sm text-stone-700 underline hover:text-stone-900 dark:text-stone-300"
          >
            Lihat PRD lengkap Feature ini
          </button>
        </aside>
      </div>
      <EvidencePreviewModal
        isOpen={preview !== null}
        onClose={() => setPreview(null)}
        evidence={preview}
      />
    </TaskDetailPageFrame>
  );
};
