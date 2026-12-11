import React, { useEffect, useState } from 'react';
import { Alert } from '../atoms/Alert';
import { Select } from '../atoms/Select';
import { Modal } from '../molecules/Modal';
import type { PickerOption } from './TicketToBugModal';

/** USER-TICKETS TK-P2 (AC-5.2): link a ticket to a Bug that already tracks the same problem. */
export interface LinkTicketBugModalProps {
  isOpen: boolean;
  bugs: PickerOption[];
  isSaving: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (bugId: string) => void;
}

export const LinkTicketBugModal: React.FC<LinkTicketBugModalProps> = ({
  isOpen,
  bugs,
  isSaving,
  error,
  onClose,
  onSubmit,
}) => {
  const [bugId, setBugId] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setBugId('');
    setShowErrors(false);
  }, [isOpen]);

  const submit = () => {
    if (isSaving) return;
    if (!bugId) {
      setShowErrors(true);
      return;
    }
    onSubmit(bugId);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gabung ke bug"
      description="Tiket menaut ke bug yang sudah ada; tidak ada bug baru."
      primaryActionLabel="Gabungkan"
      onPrimaryAction={submit}
      isPrimaryLoading={isSaving}
      secondaryActionLabel="Batal"
    >
      <div className="space-y-3">
        {bugs.length === 0 ? (
          <p className="text-sm text-stone-600 dark:text-stone-300">
            Belum ada bug terbuka di Workspace ini. Pakai "Jadikan bug".
          </p>
        ) : (
          <Select
            id="link-ticket-bug"
            label="Bug"
            value={bugId}
            error={showErrors && !bugId ? 'Pilih bug' : undefined}
            onChange={(event) => setBugId(event.target.value)}
          >
            <option value="">Pilih bug</option>
            {bugs.map((bug) => (
              <option key={bug.id} value={bug.id}>
                {bug.label}
              </option>
            ))}
          </Select>
        )}
        {error && (
          <Alert tone="error" title="Tiket gagal digabungkan">
            {error}
          </Alert>
        )}
      </div>
    </Modal>
  );
};
