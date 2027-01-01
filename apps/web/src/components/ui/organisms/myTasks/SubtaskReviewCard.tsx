import React, { useState } from 'react';
import type { TaskStatus } from '@qlick/contracts';
import { Button } from '../../atoms/Button';
import { Textarea } from '../../atoms/Textarea';

export interface SubtaskReviewCardProps {
  status: TaskStatus;
  /** False for a PO or Admin who did the work: someone else has to approve it. */
  canApprove: boolean;
  isSaving: boolean;
  onApprove: () => void;
  onRequestChanges: (note: string) => void;
  onReopen: (reason: string) => void;
}

const titleClass = 'text-base font-bold text-stone-900 dark:text-stone-100';
const textClass = 'text-sm text-stone-700 dark:text-stone-300';

/**
 * Keputusan Planner (Owner, Admin, PO) atas Subtask Developer: menyetujui atau meminta perbaikan saat
 * review (FLOW-014), dan membuka kembali Subtask yang sudah selesai atau dibatalkan.
 */
export const SubtaskReviewCard: React.FC<SubtaskReviewCardProps> = ({
  status,
  canApprove,
  isSaving,
  onApprove,
  onRequestChanges,
  onReopen,
}) => {
  const [step, setStep] = useState<'idle' | 'approve' | 'note'>('idle');
  const [note, setNote] = useState('');
  const isReview = status === 'in_review';
  if (!isReview && status !== 'done' && status !== 'canceled') return null;

  const cancel = (
    <Button variant="outline" size="sm" disabled={isSaving} onClick={() => setStep('idle')}>
      Batal
    </Button>
  );
  const submitNote = () => (isReview ? onRequestChanges(note.trim()) : onReopen(note.trim()));

  return (
    <section
      aria-labelledby="subtask-review-title"
      className="space-y-4 rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800 dark:bg-[#1C1A19]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl space-y-1">
          <h2 id="subtask-review-title" className={titleClass}>
            {isReview
              ? 'Putuskan tanpa menunggu QA'
              : status === 'done'
                ? 'Subtask sudah selesai'
                : 'Subtask dibatalkan'}
          </h2>
          <p className={textClass}>
            {isReview
              ? 'Biasanya QA Feature ini yang meninjau. Bila Anda yang memutuskan, nama Anda tercatat sebagai peninjau.'
              : 'Buka kembali bila masih ada yang harus dikerjakan atau pelaksananya perlu diganti.'}
          </p>
          {isReview && !canApprove && (
            <p className={textClass}>
              Subtask ini Anda kerjakan sendiri, jadi harus disetujui orang lain.
            </p>
          )}
        </div>
        {step === 'idle' && (
          <div className="flex flex-wrap gap-2">
            {isReview && canApprove && (
              <Button variant="primary" size="sm" onClick={() => setStep('approve')}>
                Setujui
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setStep('note')}>
              {isReview ? 'Minta perbaikan' : 'Buka kembali'}
            </Button>
          </div>
        )}
      </div>

      {step === 'approve' && (
        <div
          role="alertdialog"
          aria-labelledby="subtask-review-confirm"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800/70 dark:bg-amber-950/30"
        >
          <p id="subtask-review-confirm" className="text-sm text-amber-950 dark:text-amber-100">
            Setujui Subtask ini dan tandai <strong>Selesai</strong>?
          </p>
          <div className="flex gap-2">
            <Button variant="primary" size="sm" isLoading={isSaving} onClick={onApprove}>
              Ya, setujui
            </Button>
            {cancel}
          </div>
        </div>
      )}

      {step === 'note' && (
        <div className="space-y-3">
          <Textarea
            id="subtask-review-note"
            label={isReview ? 'Yang perlu diperbaiki (wajib)' : 'Alasan dibuka kembali (wajib)'}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            maxLength={2000}
            className="text-sm"
          />
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {isReview
              ? 'Developer membaca catatan ini di atas halaman Subtask.'
              : 'Alasan ini tampil di halaman Subtask dan Aktivitas. Feature yang sudah selesai ikut dibuka kembali.'}
          </p>
          <div className="flex gap-2">
            <Button
              variant="primary"
              size="sm"
              isLoading={isSaving}
              disabled={!note.trim()}
              onClick={submitNote}
            >
              {isReview ? 'Kembalikan ke Developer' : 'Buka kembali Subtask'}
            </Button>
            {cancel}
          </div>
        </div>
      )}
    </section>
  );
};
