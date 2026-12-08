import React, { useState } from 'react';
import { Bug as BugIcon, Plus } from 'lucide-react';
import {
  BugEnvironmentSchema,
  BugSeveritySchema,
  type BugEnvironment,
  type BugSeverity,
  type BugWithContext,
} from '@qlick/contracts';
import { Alert } from '../atoms/Alert';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Input } from '../atoms/Input';
import { LoadingSpinner } from '../atoms/LoadingSpinner';
import { Select } from '../atoms/Select';
import { Textarea } from '../atoms/Textarea';
import { BugStatusBadge } from '../molecules/BugStatusBadge';
import { BUG_ENVIRONMENT_LABELS, BUG_SEVERITY_LABELS } from '../../../lib/utils/bugLabels';

/**
 * BUG-SOURCES BI-P1 (AC-2.1, AC-4.2): a Developer logs a finding on the Feature of the Subtask
 * they are working on. The backend stores it as `needs_triage`; QA sets the final severity,
 * assignee and Requirement during triage.
 */

export interface ReportBugDraft {
  title: string;
  reproductionDetails: string;
  environment: BugEnvironment;
  severity: BugSeverity;
}

const EMPTY_DRAFT: ReportBugDraft = {
  title: '',
  reproductionDetails: '',
  environment: 'development',
  severity: 'medium',
};

export interface ReportBugPanelProps {
  featureTitle: string;
  /** Findings this Developer logged on the Feature; null while loading or after an error. */
  findings: BugWithContext[] | null;
  isLoading: boolean;
  error: string | null;
  isSaving: boolean;
  onRetry: () => void;
  onSubmit: (draft: ReportBugDraft) => Promise<boolean> | void;
  onOpenBug: (bugId: string) => void;
}

export const ReportBugPanel: React.FC<ReportBugPanelProps> = ({
  featureTitle,
  findings,
  isLoading,
  error,
  isSaving,
  onRetry,
  onSubmit,
  onOpenBug,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<ReportBugDraft>(EMPTY_DRAFT);

  const canSubmit =
    draft.title.trim().length > 0 && draft.reproductionDetails.trim().length > 0 && !isSaving;

  const update = <K extends keyof ReportBugDraft>(key: K, value: ReportBugDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const saved = await onSubmit({
      ...draft,
      title: draft.title.trim(),
      reproductionDetails: draft.reproductionDetails.trim(),
    });
    if (saved !== false) {
      setDraft(EMPTY_DRAFT);
      setShowForm(false);
    }
  };

  return (
    <Card className="space-y-3 p-4" aria-busy={isLoading} aria-labelledby="report-bug-title">
      <div className="flex items-center justify-between gap-2">
        <h3
          id="report-bug-title"
          className="flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100"
        >
          <BugIcon className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          Temuan bug saya{findings ? ` (${findings.length})` : ''}
        </h3>
        {!showForm && (
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => setShowForm(true)}
          >
            Catat bug
          </Button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={(event) => void submit(event)}
          aria-label="Catat bug"
          className="space-y-2 rounded-xl border border-stone-200 p-3 dark:border-stone-800"
        >
          <p className="text-xs text-stone-600 dark:text-stone-400">
            Feature: <span className="font-semibold">{featureTitle}</span>
          </p>
          <Input
            label="Judul"
            value={draft.title}
            maxLength={255}
            onChange={(event) => update('title', event.target.value)}
          />
          <Textarea
            label="Langkah reproduksi"
            value={draft.reproductionDetails}
            maxLength={20000}
            rows={4}
            onChange={(event) => update('reproductionDetails', event.target.value)}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <Select
              label="Environment"
              value={draft.environment}
              onChange={(event) => update('environment', event.target.value as BugEnvironment)}
            >
              {BugEnvironmentSchema.options.map((value) => (
                <option key={value} value={value}>
                  {BUG_ENVIRONMENT_LABELS[value]}
                </option>
              ))}
            </Select>
            <Select
              label="Perkiraan severity"
              value={draft.severity}
              onChange={(event) => update('severity', event.target.value as BugSeverity)}
            >
              {BugSeveritySchema.options.map((value) => (
                <option key={value} value={value}>
                  {BUG_SEVERITY_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            Bug masuk antrean triase QA. QA menetapkan severity akhir, Developer yang memperbaiki,
            dan Requirement.
          </p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={!canSubmit} isLoading={isSaving}>
              Kirim ke triase
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowForm(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      {isLoading && (
        <div
          role="status"
          className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400"
        >
          <LoadingSpinner size="sm" /> Memuat temuan…
        </div>
      )}

      {!isLoading && error && (
        <div className="space-y-2">
          <Alert tone="error" title="Temuan gagal dimuat">
            {error}
          </Alert>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      )}

      {!isLoading && !error && findings && findings.length === 0 && !showForm && (
        <p className="rounded-xl bg-stone-50 px-3 py-3 text-center text-xs text-stone-500 dark:bg-stone-900/60 dark:text-stone-400">
          Belum ada bug yang kamu catat di Feature ini.
        </p>
      )}

      {!isLoading && !error && findings && findings.length > 0 && (
        <ul className="space-y-2">
          {findings.map((bug) => (
            <li key={bug.id}>
              <button
                type="button"
                onClick={() => onOpenBug(bug.id)}
                className="flex min-h-11 w-full flex-col gap-1 rounded-xl border border-stone-200 p-3 text-left hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] sm:flex-row sm:items-center sm:justify-between dark:border-stone-800 dark:hover:bg-stone-900/60"
              >
                <span className="min-w-0 truncate text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {bug.title}
                </span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  {BUG_ENVIRONMENT_LABELS[bug.environment]} · {BUG_SEVERITY_LABELS[bug.severity]}
                  <BugStatusBadge status={bug.status} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
