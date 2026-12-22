import React, { useState } from 'react';
import { CheckCircle2, Rocket, ShieldAlert } from 'lucide-react';
import {
  RELEASE_QA_DECISION_LABELS,
  type RecordReleaseQaDecisionInput,
  type RecordReleaseReleasedInput,
  type ReleaseDetail,
  type ReleaseQaDecision,
} from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Input } from '../../atoms/Input';
import { Select } from '../../atoms/Select';
import { Textarea } from '../../atoms/Textarea';

export interface ReleaseDecisionPanelProps {
  release: ReleaseDetail;
  currentUserId: string | null;
  userRole: string;
  isBusy: boolean;
  onRecordQaDecision: (input: RecordReleaseQaDecisionInput) => Promise<void> | void;
  onRecordPoApproval: () => Promise<void> | void;
  onMarkReleased: (input: RecordReleaseReleasedInput) => Promise<void> | void;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * QA-KPI-DATA KD-P3 (`AC-6.3`–`AC-6.5`, `RELEASE-005`):
 * Shows server-computed Q3 gate (`gateOk`) and role-gated actions for QA Coordinator Go/No-Go,
 * PO/Owner/Admin approval, and actual release timestamp (allowed even without Go/No-Go).
 */
export const ReleaseDecisionPanel: React.FC<ReleaseDecisionPanelProps> = ({
  release,
  currentUserId,
  userRole,
  isBusy,
  onRecordQaDecision,
  onRecordPoApproval,
  onMarkReleased,
}) => {
  const role = userRole.toLowerCase();
  const isCoordinator = role === 'qa' && currentUserId === release.qaCoordinator.id;
  const isAdmin = role === 'owner' || role === 'admin';
  const canPoApprove = role === 'po' || isAdmin;
  const canMarkReleased = isAdmin || isCoordinator;
  const isCancelled = release.status === 'cancelled';
  const isReleased = release.status === 'released';

  const [qaDecision, setQaDecision] = useState<ReleaseQaDecision>(release.qaDecision || 'go');
  const [qaNote, setQaNote] = useState(release.qaDecisionNote || '');
  const [releasedAtLocal, setReleasedAtLocal] = useState('');
  const [showQaForm, setShowQaForm] = useState(false);
  const [showReleaseForm, setShowReleaseForm] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const gateBadge =
    release.gateOk === null ? (
      <Badge variant="neutral">Belum rilis</Badge>
    ) : release.gateOk ? (
      <Badge variant="passed">Gate Q3 lulus</Badge>
    ) : (
      <Badge variant="blocked">Gate Q3 gagal</Badge>
    );

  const handleQaSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (qaDecision === 'no_go' && !qaNote.trim()) {
      setLocalError('Catatan wajib diisi untuk keputusan No-Go.');
      return;
    }
    setLocalError(null);
    await onRecordQaDecision({
      decision: qaDecision,
      note: qaNote.trim() || null,
    });
    setShowQaForm(false);
  };

  const handleReleaseSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (releasedAtLocal) {
      const parsed = new Date(releasedAtLocal);
      if (Number.isNaN(parsed.getTime())) {
        setLocalError('Format tanggal rilis tidak valid.');
        return;
      }
      setLocalError(null);
      await onMarkReleased({ releasedAt: parsed.toISOString() });
    } else {
      setLocalError(null);
      await onMarkReleased({});
    }
    setShowReleaseForm(false);
  };

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {release.gateOk === false ? (
            <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          )}
          <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            Keputusan Rilis &amp; Gate Q3
          </h2>
        </div>
        {gateBadge}
      </div>

      {localError && <Alert tone="error">{localError}</Alert>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 dark:border-stone-800 dark:bg-stone-900/40">
          <p className="text-xs text-stone-500 dark:text-stone-400">Go/No-Go QA</p>
          <p className="mt-1 text-sm font-semibold text-stone-900 dark:text-stone-100">
            {release.qaDecision ? RELEASE_QA_DECISION_LABELS[release.qaDecision] : '—'}
          </p>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
            {release.qaCoordinator.name} · {formatDateTime(release.qaDecidedAt)}
          </p>
          {release.qaDecisionNote && (
            <p className="mt-1 text-xs text-stone-700 dark:text-stone-300">
              {release.qaDecisionNote}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 dark:border-stone-800 dark:bg-stone-900/40">
          <p className="text-xs text-stone-500 dark:text-stone-400">Persetujuan PO</p>
          <p className="mt-1 text-sm font-semibold text-stone-900 dark:text-stone-100">
            {release.poApprovedBy ? release.poApprovedBy.name : '—'}
          </p>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
            {formatDateTime(release.poApprovedAt)}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 dark:border-stone-800 dark:bg-stone-900/40">
          <p className="text-xs text-stone-500 dark:text-stone-400">Rilis Aktual</p>
          <p className="mt-1 text-sm font-semibold text-stone-900 dark:text-stone-100">
            {formatDateTime(release.releasedAt)}
          </p>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
            Dihitung server: Go &amp; waktu ≤ rilis
          </p>
        </div>
      </div>

      {!isCancelled && (
        <div className="flex flex-wrap gap-2">
          {isCoordinator && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isBusy}
              onClick={() => setShowQaForm((prev) => !prev)}
            >
              Catat Go/No-Go
            </Button>
          )}
          {canPoApprove && !release.poApprovedAt && (
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={isBusy || release.qaDecision !== 'go'}
              title={
                release.qaDecision !== 'go'
                  ? 'Menunggu keputusan Go dari koordinator QA.'
                  : undefined
              }
              onClick={onRecordPoApproval}
            >
              Setujui Rilis
            </Button>
          )}
          {canMarkReleased && !isReleased && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isBusy}
              onClick={() => setShowReleaseForm((prev) => !prev)}
            >
              <Rocket className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Catat Tanggal Rilis
            </Button>
          )}
        </div>
      )}

      {showQaForm && isCoordinator && !isCancelled && (
        <form
          onSubmit={handleQaSubmit}
          className="space-y-3 rounded-xl border border-stone-200 p-3 dark:border-stone-800"
        >
          <Select
            label="Keputusan QA"
            value={qaDecision}
            onChange={(event) => setQaDecision(event.target.value as ReleaseQaDecision)}
          >
            <option value="go">Go — siap rilis</option>
            <option value="no_go">No-Go — tahan rilis</option>
          </Select>
          <Textarea
            label={qaDecision === 'no_go' ? 'Catatan No-Go (wajib)' : 'Catatan (opsional)'}
            value={qaNote}
            onChange={(event) => setQaNote(event.target.value)}
            rows={2}
            required={qaDecision === 'no_go'}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={isBusy}>
              Simpan Keputusan
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isBusy}
              onClick={() => setShowQaForm(false)}
            >
              Batal
            </Button>
          </div>
        </form>
      )}

      {showReleaseForm && canMarkReleased && !isReleased && !isCancelled && (
        <form
          onSubmit={handleReleaseSubmit}
          className="space-y-3 rounded-xl border border-stone-200 p-3 dark:border-stone-800"
        >
          <Alert tone="warning">
            Rilis tetap dapat dicatat walau Go/No-Go belum ada; Gate Q3 otomatis bernilai{' '}
            <strong>gagal</strong> untuk audit kepatuhan.
          </Alert>
          <Input
            label="Waktu rilis aktual (kosongkan untuk waktu sekarang)"
            type="datetime-local"
            value={releasedAtLocal}
            onChange={(event) => setReleasedAtLocal(event.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={isBusy}>
              Simpan Tanggal Rilis
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isBusy}
              onClick={() => setShowReleaseForm(false)}
            >
              Batal
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
};
