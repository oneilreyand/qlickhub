import React, { useState } from 'react';
import {
  BugSeveritySchema,
  TicketChannelSchema,
  type BugSeverity,
  type CreateTicketInput,
  type TicketChannel,
} from '@qlick/contracts';
import { Alert } from '../atoms/Alert';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { Textarea } from '../atoms/Textarea';
import { Modal } from '../molecules/Modal';
import { BUG_SEVERITY_LABELS, TICKET_CHANNEL_LABELS } from '../../../lib/utils/bugLabels';

/**
 * USER-TICKETS TK-P1 (AC-2.1): record a ticket. Reporter contact (email/phone) is not collected
 * until the privacy policy is confirmed (U3, decided at G2).
 */
export interface CreateTicketModalProps {
  isOpen: boolean;
  isSaving: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (input: CreateTicketInput) => void;
  /** For tests: the clock used for the default "received" time. */
  now?: Date;
}

const toLocalInput = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export const CreateTicketModal: React.FC<CreateTicketModalProps> = ({
  isOpen,
  isSaving,
  error,
  onClose,
  onSubmit,
  now,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<BugSeverity>('medium');
  const [channel, setChannel] = useState<TicketChannel>('whatsapp');
  const [receivedAt, setReceivedAt] = useState(() => toLocalInput(now ?? new Date()));
  const [reporterName, setReporterName] = useState('');
  const [customerRef, setCustomerRef] = useState('');
  // Errors show once the user tries to save, so an untouched form is not all red, and a blocked
  // save says which field is missing instead of a silently disabled button.
  const [showErrors, setShowErrors] = useState(false);

  const missing = {
    title: title.trim() === '',
    description: description.trim() === '',
    receivedAt: receivedAt === '',
    reporterName: reporterName.trim() === '',
  };
  const valid = !Object.values(missing).some(Boolean);
  const required = (isMissing: boolean) => (showErrors && isMissing ? 'Wajib diisi' : undefined);

  const submit = () => {
    if (isSaving) return;
    if (!valid) {
      setShowErrors(true);
      return;
    }
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      severity,
      channel,
      receivedAt: new Date(receivedAt).toISOString(),
      reporterName: reporterName.trim(),
      customerRef: customerRef.trim() || null,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Catat tiket user"
      description="Data pelapor hanya terlihat oleh Support, QA, Owner, dan Admin."
      primaryActionLabel="Simpan tiket"
      onPrimaryAction={submit}
      isPrimaryLoading={isSaving}
      secondaryActionLabel="Batal"
      size="lg"
    >
      <div className="space-y-3">
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Semua kolom wajib diisi, kecuali yang bertanda (opsional).
        </p>
        <Input
          label="Judul"
          error={required(missing.title)}
          value={title}
          maxLength={255}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Textarea
          label="Uraian keluhan"
          error={required(missing.description)}
          rows={4}
          value={description}
          maxLength={20000}
          onChange={(event) => setDescription(event.target.value)}
        />
        {/* Two columns at most: at three, "Diterima" was too narrow to show the full time. */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            id="create-ticket-channel"
            label="Kanal"
            value={channel}
            onChange={(event) => setChannel(event.target.value as TicketChannel)}
          >
            {TicketChannelSchema.options.map((value) => (
              <option key={value} value={value}>
                {TICKET_CHANNEL_LABELS[value]}
              </option>
            ))}
          </Select>
          <Select
            id="create-ticket-severity"
            label="Perkiraan severity"
            value={severity}
            onChange={(event) => setSeverity(event.target.value as BugSeverity)}
          >
            {BugSeveritySchema.options.map((value) => (
              <option key={value} value={value}>
                {BUG_SEVERITY_LABELS[value]}
              </option>
            ))}
          </Select>
          <Input
            label="Diterima"
            type="datetime-local"
            error={required(missing.receivedAt)}
            value={receivedAt}
            onChange={(event) => setReceivedAt(event.target.value)}
          />
          <Input
            label="Nama pelapor"
            error={required(missing.reporterName)}
            value={reporterName}
            maxLength={255}
            onChange={(event) => setReporterName(event.target.value)}
          />
          <Input
            label="ID pelanggan (opsional)"
            value={customerRef}
            maxLength={255}
            onChange={(event) => setCustomerRef(event.target.value)}
          />
        </div>
        {error && (
          <Alert tone="error" title="Tiket gagal disimpan">
            {error}
          </Alert>
        )}
      </div>
    </Modal>
  );
};
