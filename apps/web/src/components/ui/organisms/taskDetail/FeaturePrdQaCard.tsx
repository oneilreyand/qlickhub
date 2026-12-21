import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, Clock } from 'lucide-react';
import type {
  FeaturePrdQaMilestone,
  PrdQaCorrectionField,
} from '@qlick/contracts';
import { prdQaService } from '../../../../lib/api/prdQaService';
import { Alert } from '../../atoms/Alert';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Input } from '../../atoms/Input';
import { Select } from '../../atoms/Select';
import { Skeleton } from '../../atoms/Skeleton';
import { Textarea } from '../../atoms/Textarea';

export interface FeaturePrdQaCardProps {
  workspaceId: string;
  featureTaskId: string;
  userRole: string;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Belum tercatat';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * QA-KPI-DATA KD-P2 (`AC-5.1`–`AC-5.3`, `ADR-054`, `AI-021`): Atomic card displaying server-stamped
 * PRD receipt/review milestones on a Feature. QA marks receipt/review; Owner/Admin may correct a
 * timestamp with a mandatory reason; other roles view read-only.
 */
export const FeaturePrdQaCard: React.FC<FeaturePrdQaCardProps> = ({
  workspaceId,
  featureTaskId,
  userRole,
}) => {
  const role = userRole.toLowerCase();
  const isQa = role === 'qa';
  const isAdmin = role === 'owner' || role === 'admin';

  const [milestone, setMilestone] = useState<FeaturePrdQaMilestone | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCorrection, setShowCorrection] = useState(false);
  const [correctionField, setCorrectionField] = useState<PrdQaCorrectionField>('received_at');
  const [correctionValue, setCorrectionValue] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await prdQaService.getMilestone(workspaceId, featureTaskId);
      setMilestone(response.milestone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat status PRD QA.');
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, featureTaskId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkReceived = async () => {
    setIsBusy(true);
    setError(null);
    try {
      const response = await prdQaService.markReceived(workspaceId, featureTaskId);
      setMilestone(response.milestone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat PRD diterima.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleMarkReviewed = async () => {
    setIsBusy(true);
    setError(null);
    try {
      const response = await prdQaService.markReviewed(workspaceId, featureTaskId);
      setMilestone(response.milestone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat PRD sudah direview.');
    } finally {
      setIsBusy(false);
    }
  };

  const openCorrection = () => {
    if (!milestone) return;
    setCorrectionField('received_at');
    setCorrectionValue(toDatetimeLocalValue(milestone.receivedAt));
    setCorrectionReason('');
    setShowCorrection(true);
    setError(null);
  };

  const handleFieldChange = (field: PrdQaCorrectionField) => {
    setCorrectionField(field);
    if (!milestone) return;
    const raw = field === 'received_at' ? milestone.receivedAt : milestone.reviewedAt;
    setCorrectionValue(raw ? toDatetimeLocalValue(raw) : '');
  };

  const handleCorrectionSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!correctionValue || !correctionReason.trim()) return;
    const parsed = new Date(correctionValue);
    if (Number.isNaN(parsed.getTime())) {
      setError('Format tanggal koreksi tidak valid.');
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      const response = await prdQaService.correctMilestone(workspaceId, featureTaskId, {
        field: correctionField,
        value: parsed.toISOString(),
        reason: correctionReason.trim(),
      });
      setMilestone(response.milestone);
      setShowCorrection(false);
      setCorrectionReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengoreksi tanggal PRD QA.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card className="space-y-3 p-4" aria-labelledby="feature-prd-qa-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="feature-prd-qa-title"
          className="flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100"
        >
          <CalendarCheck2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          PRD untuk QA
        </h3>
        <Badge variant={milestone?.reviewedAt ? 'passed' : milestone ? 'review' : 'neutral'}>
          {milestone?.reviewedAt
            ? 'Direview'
            : milestone
              ? 'Diterima'
              : 'Belum dicatat'}
        </Badge>
      </div>

      {isLoading ? (
        <Skeleton className="h-16 w-full rounded-xl" />
      ) : (
        <>
          {error && <Alert tone="error">{error}</Alert>}

          <dl className="space-y-2 text-xs">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="flex items-center gap-1 font-medium text-stone-500 dark:text-stone-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                PRD diterima
              </dt>
              <dd className="text-stone-900 dark:text-stone-100">
                {milestone
                  ? `${formatDateTime(milestone.receivedAt)} · ${milestone.receivedBy.name}`
                  : 'Belum tercatat'}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <dt className="flex items-center gap-1 font-medium text-stone-500 dark:text-stone-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                PRD sudah direview
              </dt>
              <dd className="text-stone-900 dark:text-stone-100">
                {milestone?.reviewedAt
                  ? `${formatDateTime(milestone.reviewedAt)} · ${milestone.reviewedBy?.name ?? 'QA'}`
                  : 'Belum tercatat'}
              </dd>
            </div>
          </dl>

          {isQa && (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                variant={milestone ? 'outline' : 'primary'}
                size="sm"
                isLoading={isBusy}
                disabled={isBusy || Boolean(milestone)}
                onClick={() => void handleMarkReceived()}
                className="min-h-10 w-full sm:w-auto"
              >
                PRD diterima
              </Button>
              <Button
                variant={milestone && !milestone.reviewedAt ? 'primary' : 'outline'}
                size="sm"
                isLoading={isBusy}
                disabled={isBusy || !milestone || Boolean(milestone.reviewedAt)}
                onClick={() => void handleMarkReviewed()}
                className="min-h-10 w-full sm:w-auto"
              >
                PRD sudah direview
              </Button>
            </div>
          )}

          {isAdmin && milestone && !showCorrection && (
            <Button
              variant="outline"
              size="sm"
              onClick={openCorrection}
              className="min-h-10 w-full sm:w-auto"
            >
              Koreksi tanggal
            </Button>
          )}

          {isAdmin && milestone && showCorrection && (
            <form onSubmit={(e) => void handleCorrectionSubmit(e)} className="space-y-2.5 border-t border-stone-200 pt-3 dark:border-stone-800">
              <Select
                id="prd-qa-correction-field"
                label="Tanggal yang dikoreksi"
                value={correctionField}
                onChange={(event) => handleFieldChange(event.target.value as PrdQaCorrectionField)}
              >
                <option value="received_at">PRD diterima</option>
                {milestone.reviewedAt && <option value="reviewed_at">PRD sudah direview</option>}
              </Select>
              <Input
                id="prd-qa-correction-value"
                label="Tanggal & waktu baru"
                type="datetime-local"
                value={correctionValue}
                onChange={(event) => setCorrectionValue(event.target.value)}
                required
              />
              <Textarea
                id="prd-qa-correction-reason"
                label="Alasan koreksi (wajib)"
                rows={2}
                value={correctionReason}
                onChange={(event) => setCorrectionReason(event.target.value)}
                placeholder="Catat alasan audit koreksi tanggal."
                required
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isBusy}
                  disabled={isBusy || !correctionValue || !correctionReason.trim()}
                  className="min-h-10 w-full sm:w-auto"
                >
                  Simpan koreksi
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => setShowCorrection(false)}
                  className="min-h-10 w-full sm:w-auto"
                >
                  Batal
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </Card>
  );
};
