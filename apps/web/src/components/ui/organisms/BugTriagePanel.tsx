import React, { useState } from 'react';
import { Inbox } from 'lucide-react';
import {
  BugSeveritySchema,
  type BugScope,
  type BugSeverity,
  type BugSource,
  type TriageBugInput,
} from '@qlick/contracts';
import { Alert } from '../atoms/Alert';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { Select } from '../atoms/Select';
import { Textarea } from '../atoms/Textarea';
import { BugScopeSelect } from '../molecules/BugScopeSelect';
import { Tabs } from '../molecules/Tabs';
import { BUG_SEVERITY_LABELS, BUG_SOURCE_LABELS } from '../../../lib/utils/bugLabels';

/**
 * BUG-SOURCES BI-P2 (AC-3.1, AC-3.2): QA/Owner/Admin accept a `needs_triage` Bug into the fix
 * flow or reject it as a duplicate or not a bug. Rules (Requirement needed, same-Feature
 * duplicate, Developer assignee) are enforced by the API; this form only collects the choice.
 */

type Outcome = TriageBugInput['outcome'];

export interface BugTriageOption {
  id: string;
  label: string;
}

export interface BugTriagePanelProps {
  source: BugSource;
  estimatedSeverity: BugSeverity;
  developers: BugTriageOption[];
  requirements: BugTriageOption[];
  /** Accepted Bugs on the same Feature that this one may duplicate. */
  duplicateCandidates: BugTriageOption[];
  isBusy: boolean;
  error?: string | null;
  onSubmit: (input: TriageBugInput) => Promise<void> | void;
}

const OUTCOME_TABS: Array<{ id: Outcome; label: string }> = [
  { id: 'accept', label: 'Terima' },
  { id: 'duplicate', label: 'Duplikat' },
  { id: 'not_a_bug', label: 'Bukan bug' },
];

export const BugTriagePanel: React.FC<BugTriagePanelProps> = ({
  source,
  estimatedSeverity,
  developers,
  requirements,
  duplicateCandidates,
  isBusy,
  error,
  onSubmit,
}) => {
  const [outcome, setOutcome] = useState<Outcome>('accept');
  const [severity, setSeverity] = useState<BugSeverity>(estimatedSeverity);
  const [scope, setScope] = useState<BugScope | ''>('');
  const [assigneeId, setAssigneeId] = useState('');
  const [requirementId, setRequirementId] = useState('');
  const [duplicateOfBugId, setDuplicateOfBugId] = useState('');
  const [note, setNote] = useState('');

  const requirementRequired = source !== 'production' && source !== 'user_ticket';
  const canSubmit =
    !isBusy &&
    (outcome === 'accept'
      ? Boolean(assigneeId) && Boolean(scope) && (!requirementRequired || Boolean(requirementId))
      : outcome === 'duplicate'
        ? Boolean(duplicateOfBugId)
        : note.trim().length > 0);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const trimmed = note.trim();
    if (outcome === 'accept') {
      if (!scope) return;
      void onSubmit({
        outcome,
        severity,
        scope,
        assigneeId,
        requirementId: requirementId || null,
      });
    } else if (outcome === 'duplicate') {
      void onSubmit({ outcome, duplicateOfBugId, ...(trimmed ? { note: trimmed } : {}) });
    } else {
      void onSubmit({ outcome, note: trimmed });
    }
  };

  return (
    <Card className="space-y-3 p-4" aria-labelledby="bug-triage-title">
      <div className="space-y-1">
        <h2
          id="bug-triage-title"
          className="flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100"
        >
          <Inbox className="h-4 w-4 text-amber-500" aria-hidden="true" />
          Triase bug
        </h2>
        <p className="text-xs text-stone-600 dark:text-stone-400">
          Sumber: {BUG_SOURCE_LABELS[source]} · perkiraan pelapor:{' '}
          {BUG_SEVERITY_LABELS[estimatedSeverity]}
        </p>
      </div>

      <Tabs
        tabs={OUTCOME_TABS}
        activeTabId={outcome}
        onChange={(id) => setOutcome(id as Outcome)}
        variant="pills"
        ariaLabel="Hasil triase"
      />

      <form onSubmit={submit} aria-label="Form triase" className="space-y-2">
        {outcome === 'accept' && (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              <Select
                label="Severity akhir"
                value={severity}
                onChange={(event) => setSeverity(event.target.value as BugSeverity)}
              >
                {BugSeveritySchema.options.map((value) => (
                  <option key={value} value={value}>
                    {BUG_SEVERITY_LABELS[value]}
                  </option>
                ))}
              </Select>
              <BugScopeSelect id="bug-triage-scope" value={scope} onChange={setScope} />
              <Select
                label="Developer"
                value={assigneeId}
                onChange={(event) => setAssigneeId(event.target.value)}
              >
                <option value="">Pilih Developer</option>
                {developers.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <Select
              label={requirementRequired ? 'Requirement' : 'Requirement (opsional)'}
              value={requirementId}
              onChange={(event) => setRequirementId(event.target.value)}
            >
              <option value="">
                {requirementRequired ? 'Pilih Requirement' : 'Tanpa Requirement'}
              </option>
              {requirements.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
            {requirements.length === 0 && requirementRequired && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                Feature ini belum punya Requirement. Tautkan Requirement di Feature lebih dulu.
              </p>
            )}
          </>
        )}

        {outcome === 'duplicate' && (
          <>
            <Select
              label="Duplikat dari"
              value={duplicateOfBugId}
              onChange={(event) => setDuplicateOfBugId(event.target.value)}
            >
              <option value="">Pilih bug asal</option>
              {duplicateCandidates.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
            {duplicateCandidates.length === 0 && (
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Belum ada bug lain yang sudah diterima di Feature ini.
              </p>
            )}
            <Textarea
              label="Catatan (opsional)"
              value={note}
              rows={2}
              maxLength={2000}
              onChange={(event) => setNote(event.target.value)}
            />
          </>
        )}

        {outcome === 'not_a_bug' && (
          <Textarea
            label="Alasan"
            value={note}
            rows={3}
            maxLength={2000}
            onChange={(event) => setNote(event.target.value)}
          />
        )}

        {error && (
          <Alert tone="error" title="Triase gagal">
            {error}
          </Alert>
        )}

        <Button
          type="submit"
          size="sm"
          disabled={!canSubmit}
          isLoading={isBusy}
          variant={outcome === 'accept' ? 'primary' : 'outline'}
        >
          {outcome === 'accept' ? 'Terima & tugaskan' : 'Tolak bug'}
        </Button>
      </form>
    </Card>
  );
};
