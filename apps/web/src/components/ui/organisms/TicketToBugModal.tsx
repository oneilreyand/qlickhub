import React, { useEffect, useState } from 'react';
import {
  BugSeveritySchema,
  type BugScope,
  type BugSeverity,
  type TicketDetail,
  type TicketToBugInput,
} from '@qlick/contracts';
import { Alert } from '../atoms/Alert';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { BugScopeSelect } from '../molecules/BugScopeSelect';
import { Modal } from '../molecules/Modal';
import { BUG_SEVERITY_LABELS } from '../../../lib/utils/bugLabels';

export interface PickerOption {
  id: string;
  label: string;
}

/**
 * USER-TICKETS TK-P2 (AC-5.1): QA/Owner/Admin turn a ticket into a Bug. By default the Bug goes on
 * the Workspace's "Perbaikan production" Feature; another Feature can be chosen.
 */
export interface TicketToBugModalProps {
  isOpen: boolean;
  ticket: Pick<TicketDetail, 'title' | 'severity'>;
  features: PickerOption[];
  developers: PickerOption[];
  isSaving: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (input: TicketToBugInput) => void;
}

const PRODUCTION_FIXES = 'production_fixes';

export const TicketToBugModal: React.FC<TicketToBugModalProps> = ({
  isOpen,
  ticket,
  features,
  developers,
  isSaving,
  error,
  onClose,
  onSubmit,
}) => {
  const [target, setTarget] = useState(PRODUCTION_FIXES);
  const [severity, setSeverity] = useState<BugSeverity>(ticket.severity);
  const [assigneeId, setAssigneeId] = useState('');
  const [scope, setScope] = useState<BugScope | ''>('');
  const [title, setTitle] = useState(ticket.title);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTarget(PRODUCTION_FIXES);
    setSeverity(ticket.severity);
    setAssigneeId('');
    setScope('');
    setTitle(ticket.title);
    setShowErrors(false);
  }, [isOpen, ticket.severity, ticket.title]);

  const missingAssignee = assigneeId === '';
  const missingTitle = title.trim() === '';
  const missingScope = scope === '';

  const submit = () => {
    if (isSaving) return;
    if (missingAssignee || missingTitle || !scope) {
      setShowErrors(true);
      return;
    }
    onSubmit({
      ...(target === PRODUCTION_FIXES ? { useProductionFixes: true } : { featureTaskId: target }),
      severity,
      scope,
      assigneeId,
      title: title.trim(),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Jadikan bug"
      description="Bug dibuat dari tiket ini dan keduanya saling tertaut. Data pelapor tidak ikut ke bug."
      primaryActionLabel="Buat bug"
      onPrimaryAction={submit}
      isPrimaryLoading={isSaving}
      secondaryActionLabel="Batal"
      size="lg"
    >
      <div className="space-y-3">
        <Select
          id="ticket-to-bug-feature"
          label="Feature"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
        >
          <option value={PRODUCTION_FIXES}>Perbaikan production (otomatis)</option>
          {features.map((feature) => (
            <option key={feature.id} value={feature.id}>
              {feature.label}
            </option>
          ))}
        </Select>
        <Input
          id="ticket-to-bug-title"
          label="Judul bug"
          value={title}
          maxLength={255}
          error={showErrors && missingTitle ? 'Wajib diisi' : undefined}
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            id="ticket-to-bug-severity"
            label="Severity"
            value={severity}
            onChange={(event) => setSeverity(event.target.value as BugSeverity)}
          >
            {BugSeveritySchema.options.map((value) => (
              <option key={value} value={value}>
                {BUG_SEVERITY_LABELS[value]}
              </option>
            ))}
          </Select>
          <Select
            id="ticket-to-bug-assignee"
            label="Developer"
            value={assigneeId}
            error={showErrors && missingAssignee ? 'Pilih Developer' : undefined}
            onChange={(event) => setAssigneeId(event.target.value)}
          >
            <option value="">Pilih Developer</option>
            {developers.map((developer) => (
              <option key={developer.id} value={developer.id}>
                {developer.label}
              </option>
            ))}
          </Select>
        </div>
        <BugScopeSelect
          id="ticket-to-bug-scope"
          value={scope}
          onChange={setScope}
          error={showErrors && missingScope ? 'Pilih scope' : undefined}
        />
        {error && (
          <Alert tone="error" title="Bug gagal dibuat">
            {error}
          </Alert>
        )}
      </div>
    </Modal>
  );
};
