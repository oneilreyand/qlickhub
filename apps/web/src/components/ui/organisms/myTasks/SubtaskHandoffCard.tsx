import React, { useState } from 'react';
import { CheckCircle2, Clock, Send } from 'lucide-react';
import { Button } from '../../atoms/Button';
import { Input } from '../../atoms/Input';
import { Textarea } from '../../atoms/Textarea';
import { formatQaHandoffBody } from '../../../../lib/utils/qaHandoff';

export type SubtaskHandoffState = 'ready' | 'in_review';

export interface SubtaskHandoffCardProps {
  state: SubtaskHandoffState;
  /** Subtask dikembalikan QA; kartu memakai kata "kirim ulang". */
  isRevision?: boolean;
  checkedCount: number;
  totalCriteria: number;
  /** Pengguna aktif adalah pelaksana subtask. Selain itu (Planner) kirim perlu konfirmasi. */
  isActorAssignee: boolean;
  assigneeName?: string;
  /** Nama QA yang ditugaskan pada Feature; kosong bila belum ada atau tidak dapat dimuat. */
  reviewerNames?: string[];
  isSending: boolean;
  onSend: (message?: string) => void;
  onShowCriteria: () => void;
}

const cardClass =
  'rounded-2xl border bg-white p-5 dark:bg-[#1C1A19] border-stone-200/80 dark:border-stone-800';

/**
 * Langkah terakhir Developer (DEV-FLOW-HANDOFF-UI, DF-1): menyerahkan subtask ke QA. Developer tidak
 * menandai Selesai sendiri; QA (atau Planner selain pelaksana) yang menyetujui (§5 review independen).
 */
export const SubtaskHandoffCard: React.FC<SubtaskHandoffCardProps> = ({
  state,
  isRevision = false,
  checkedCount,
  totalCriteria,
  isActorAssignee,
  assigneeName,
  reviewerNames = [],
  isSending,
  onSend,
  onShowCriteria,
}) => {
  const [showNotes, setShowNotes] = useState(false);
  const [message, setMessage] = useState('');
  const [build, setBuild] = useState('');
  const [environment, setEnvironment] = useState('');
  const [confirmOnBehalf, setConfirmOnBehalf] = useState(false);
  const reviewerText = reviewerNames.length ? reviewerNames.join(', ') : null;

  if (state === 'in_review') {
    return (
      <section aria-labelledby="subtask-handoff-title" className={`${cardClass} flex gap-3`}>
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
        >
          <Clock className="h-4 w-4" />
        </span>
        <div className="space-y-1">
          <h2
            id="subtask-handoff-title"
            className="text-base font-bold text-stone-900 dark:text-stone-100"
          >
            Menunggu review QA
          </h2>
          <p className="text-sm text-stone-700 dark:text-stone-300">
            {reviewerText ? (
              <>
                Reviewer: <strong>{reviewerText}</strong>.{' '}
              </>
            ) : (
              'QA Feature ini akan mereview. '
            )}
            "Selesai jika" terkunci selama review.
          </p>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            Pertanyaan dari QA akan muncul di Diskusi. Bila dikembalikan, catatan perbaikan tampil
            di atas halaman ini.
          </p>
        </div>
      </section>
    );
  }

  const allChecked = totalCriteria === 0 || checkedCount === totalCriteria;
  const actionLabel = isRevision ? 'Kirim ulang ke QA' : 'Kirim ke QA';
  const send = () => onSend(formatQaHandoffBody(message, build, environment) || undefined);

  return (
    <section
      aria-labelledby="subtask-handoff-title"
      className={`${cardClass} space-y-4 ${allChecked ? 'border-[#B1E743] dark:border-[#B1E743]/60' : ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl space-y-1">
          <h2
            id="subtask-handoff-title"
            className="text-base font-bold text-stone-900 dark:text-stone-100"
          >
            {isRevision ? 'Kirim ulang ke QA' : 'Serahkan ke QA'}
          </h2>
          {allChecked ? (
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {totalCriteria > 0
                ? `Semua "Selesai jika" sudah dicentang (${checkedCount}/${totalCriteria}).`
                : 'Subtask ini tidak punya kriteria untuk dicentang.'}
            </p>
          ) : null}
          <p className="text-sm text-stone-700 dark:text-stone-300">
            Ini langkah terakhir Developer. QA menguji lalu menandai <strong>Selesai</strong>, atau
            mengembalikan dengan catatan perbaikan.
          </p>
        </div>
        {isActorAssignee || !confirmOnBehalf ? (
          <Button
            variant="primary"
            isLoading={isSending}
            disabled={!allChecked}
            rightIcon={<Send className="h-4 w-4" aria-hidden="true" />}
            onClick={() => (isActorAssignee ? send() : setConfirmOnBehalf(true))}
          >
            {isActorAssignee
              ? actionLabel
              : `${actionLabel} atas nama ${assigneeName ?? 'Developer'}`}
          </Button>
        ) : null}
      </div>

      {!isActorAssignee && confirmOnBehalf && (
        <div
          role="alertdialog"
          aria-labelledby="subtask-handoff-confirm"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800/70 dark:bg-amber-950/30"
        >
          <p id="subtask-handoff-confirm" className="text-sm text-amber-950 dark:text-amber-100">
            Subtask ini milik <strong>{assigneeName ?? 'Developer lain'}</strong>. Kirim ke QA atas
            namanya?
          </p>
          <div className="flex gap-2">
            <Button variant="primary" size="sm" isLoading={isSending} onClick={send}>
              Ya, kirim
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirmOnBehalf(false)}>
              Batal
            </Button>
          </div>
        </div>
      )}

      {!allChecked && (
        <p className="text-sm text-amber-800 dark:text-amber-300">
          Tombol aktif setelah semua "Selesai jika" dicentang —{' '}
          <button
            type="button"
            onClick={onShowCriteria}
            className="font-bold underline underline-offset-2 hover:text-amber-950 dark:hover:text-amber-100"
          >
            {checkedCount} dari {totalCriteria}, buka daftar
          </button>
        </p>
      )}

      {showNotes ? (
        <div className="space-y-3">
          <Textarea
            label="Catatan untuk QA (opsional)"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="Apa yang perlu QA tahu sebelum menguji?"
            className="w-full text-sm"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Build / versi (opsional)"
              value={build}
              onChange={(event) => setBuild(event.target.value)}
              maxLength={100}
              placeholder="mis. web-1.4.2"
            />
            <Input
              label="Lingkungan (opsional)"
              value={environment}
              onChange={(event) => setEnvironment(event.target.value)}
              maxLength={100}
              placeholder="mis. staging"
            />
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            Catatan tampil untuk QA sebagai "Siap diuji QA".
          </p>
        </div>
      ) : (
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setShowNotes(true)}
          className="min-h-[36px] text-sm font-bold text-[#3F6212] hover:text-[#1A2E05] dark:text-[#B1E743]"
        >
          + Tambah catatan untuk QA (opsional)
        </button>
      )}
    </section>
  );
};
