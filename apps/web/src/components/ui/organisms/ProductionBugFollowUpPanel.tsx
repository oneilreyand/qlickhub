import React, { useEffect, useState } from 'react';
import {
  BUG_ESCAPE_CAUSE_LABELS,
  BugEscapeCauseSchema,
  ESCAPE_CAUSES_REQUIRING_TEST_CASE,
  type BugEscapeCause,
  type BugWithContext,
  type UpdateBugProductionFollowUpInput,
} from '@qlick/contracts';
import { Alert } from '../atoms/Alert';
import { Badge } from '../atoms/Badge';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { Textarea } from '../atoms/Textarea';

export interface FollowUpTestCaseOption {
  id: string;
  label: string;
}

export interface ProductionBugFollowUpPanelProps {
  bug: BugWithContext;
  testCases: FollowUpTestCaseOption[];
  canEdit: boolean;
  isBusy: boolean;
  error?: string | null;
  onSave: (input: UpdateBugProductionFollowUpInput) => Promise<void> | void;
}

/**
 * QA-KPI-DATA KD-P2 (`AC-4.1`–`AC-4.3`, `QA-012`): Atomic organism for recording escape cause,
 * note, follow-up Test Case, and affected user count on `production` / `user_ticket` Bugs.
 */
export const ProductionBugFollowUpPanel: React.FC<ProductionBugFollowUpPanelProps> = ({
  bug,
  testCases,
  canEdit,
  isBusy,
  error,
  onSave,
}) => {
  const [escapeCause, setEscapeCause] = useState<BugEscapeCause | ''>(bug.escapeCause ?? '');
  const [escapeCauseNote, setEscapeCauseNote] = useState(bug.escapeCauseNote ?? '');
  const [followUpTestCaseId, setFollowUpTestCaseId] = useState(bug.followUpTestCaseId ?? '');
  const [affectedUserCount, setAffectedUserCount] = useState(
    bug.affectedUserCount !== null && bug.affectedUserCount !== undefined
      ? String(bug.affectedUserCount)
      : '',
  );

  useEffect(() => {
    setEscapeCause(bug.escapeCause ?? '');
    setEscapeCauseNote(bug.escapeCauseNote ?? '');
    setFollowUpTestCaseId(bug.followUpTestCaseId ?? '');
    setAffectedUserCount(
      bug.affectedUserCount !== null && bug.affectedUserCount !== undefined
        ? String(bug.affectedUserCount)
        : '',
    );
  }, [bug.id, bug.escapeCause, bug.escapeCauseNote, bug.followUpTestCaseId, bug.affectedUserCount]);

  if (bug.source !== 'production' && bug.source !== 'user_ticket') {
    return null;
  }

  const requiresTestCase = Boolean(
    escapeCause && ESCAPE_CAUSES_REQUIRING_TEST_CASE.includes(escapeCause),
  );
  const requiresNote = escapeCause === 'other';
  const parsedCount =
    affectedUserCount.trim() === '' ? null : Number.parseInt(affectedUserCount.trim(), 10);
  const countInvalid = parsedCount !== null && (Number.isNaN(parsedCount) || parsedCount < 0);

  const isComplete =
    Boolean(bug.escapeCause) &&
    (!ESCAPE_CAUSES_REQUIRING_TEST_CASE.includes(bug.escapeCause!) ||
      Boolean(bug.followUpTestCaseId)) &&
    (bug.escapeCause !== 'other' || Boolean(bug.escapeCauseNote?.trim()));

  const saveBlocker = !escapeCause
    ? 'Pilih penyebab lolos untuk menyimpan.'
    : requiresTestCase && !followUpTestCaseId
      ? 'Pilih Test Case tindak lanjut untuk menyimpan.'
      : requiresNote && !escapeCauseNote.trim()
        ? 'Tulis catatan penyebab lolos untuk menyimpan.'
        : null;
  const canSubmit = canEdit && !isBusy && !countInvalid && !saveBlocker;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !escapeCause) return;
    void onSave({
      escapeCause,
      escapeCauseNote: escapeCauseNote.trim() || null,
      followUpTestCaseId: followUpTestCaseId || null,
      affectedUserCount: parsedCount,
    });
  };

  const selectedTcLabel =
    testCases.find((item) => item.id === bug.followUpTestCaseId)?.label ??
    bug.followUpTestCaseId ??
    '—';

  return (
    <Card className="min-w-0 space-y-4 p-5" aria-labelledby="production-bug-follow-up-title">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h2
            id="production-bug-follow-up-title"
            className="text-base font-bold text-stone-900 dark:text-stone-100"
          >
            Tindak lanjut bug produksi
          </h2>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            Wajib lengkap sebelum bug produksi atau tiket user dapat terverifikasi oleh QA.
          </p>
        </div>
        <Badge variant={isComplete ? 'passed' : 'review'}>
          {isComplete ? 'Lengkap' : 'Belum lengkap'}
        </Badge>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!canEdit ? (
        <dl className="grid gap-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">Penyebab lolos</dt>
            <dd className="mt-0.5 text-stone-900 dark:text-stone-100">
              {bug.escapeCause ? BUG_ESCAPE_CAUSE_LABELS[bug.escapeCause] : 'Belum diisi'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">User terdampak</dt>
            <dd className="mt-0.5 text-stone-900 dark:text-stone-100">
              {bug.affectedUserCount !== null && bug.affectedUserCount !== undefined
                ? bug.affectedUserCount.toLocaleString('id-ID')
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">
              Test Case tindak lanjut
            </dt>
            <dd className="mt-0.5 text-stone-900 dark:text-stone-100">{selectedTcLabel}</dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">Catatan</dt>
            <dd className="mt-0.5 text-stone-900 dark:text-stone-100">
              {bug.escapeCauseNote || '—'}
            </dd>
          </div>
        </dl>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              id="bug-escape-cause"
              label="Penyebab lolos (wajib)"
              value={escapeCause}
              onChange={(event) => setEscapeCause(event.target.value as BugEscapeCause | '')}
              required
            >
              <option value="">Pilih penyebab lolos</option>
              {BugEscapeCauseSchema.options.map((option) => (
                <option key={option} value={option}>
                  {BUG_ESCAPE_CAUSE_LABELS[option]}
                </option>
              ))}
            </Select>

            <Input
              id="bug-affected-users"
              label="Jumlah user terdampak (opsional)"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={affectedUserCount}
              onChange={(event) => setAffectedUserCount(event.target.value)}
              placeholder="Contoh: 120"
              className="bg-white"
            />
          </div>

          <Select
            id="bug-follow-up-tc"
            label={`Test Case tindak lanjut${requiresTestCase ? ' (wajib)' : ' (opsional)'}`}
            value={followUpTestCaseId}
            onChange={(event) => setFollowUpTestCaseId(event.target.value)}
            required={requiresTestCase}
          >
            <option value="">
              {testCases.length === 0 ? 'Belum ada Test Case di Workspace' : 'Pilih Test Case'}
            </option>
            {testCases.map((tc) => (
              <option key={tc.id} value={tc.id}>
                {tc.label}
              </option>
            ))}
          </Select>

          <Textarea
            id="bug-escape-note"
            label={`Catatan penyebab lolos${requiresNote ? ' (wajib)' : ' (opsional)'}`}
            rows={3}
            value={escapeCauseNote}
            onChange={(event) => setEscapeCauseNote(event.target.value)}
            placeholder="Jelaskan akar masalah lolos ke produksi atau alasan lainnya."
            className="bg-white"
            required={requiresNote}
          />

          {countInvalid && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              Jumlah user terdampak harus berupa bilangan bulat ≥ 0.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
            {saveBlocker && (
              <p
                id="bug-follow-up-blocker"
                className="text-xs text-stone-600 max-sm:w-full dark:text-stone-400"
              >
                {saveBlocker}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              isLoading={isBusy}
              disabled={!canSubmit}
              aria-describedby={saveBlocker ? 'bug-follow-up-blocker' : undefined}
              className="min-h-10 w-full sm:w-auto"
            >
              Simpan tindak lanjut
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
};
