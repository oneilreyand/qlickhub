import React, { useEffect, useState } from 'react';
import {
  RELEASE_ENVIRONMENT_LABELS,
  type CreateReleaseInput,
  type ReleaseEnvironment,
} from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Input } from '../../atoms/Input';
import { Select } from '../../atoms/Select';
import { Modal } from '../../molecules/Modal';

export interface QaCoordinatorOption {
  id: string;
  name: string;
}

export interface ReleaseFormProps {
  isOpen: boolean;
  onClose: () => void;
  qaCoordinators: QaCoordinatorOption[];
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (input: CreateReleaseInput) => Promise<void> | void;
}

export const ReleaseForm: React.FC<ReleaseFormProps> = ({
  isOpen,
  onClose,
  qaCoordinators,
  isSubmitting,
  error,
  onSubmit,
}) => {
  const [version, setVersion] = useState('');
  const [environment, setEnvironment] = useState<ReleaseEnvironment>('production');
  const [plannedReleaseDate, setPlannedReleaseDate] = useState('');
  const [qaCoordinatorId, setQaCoordinatorId] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setVersion('');
      setEnvironment('production');
      setPlannedReleaseDate('');
      setQaCoordinatorId(qaCoordinators[0]?.id || '');
      setLocalError(null);
    }
  }, [isOpen, qaCoordinators]);

  const handleSubmit = async () => {
    if (!version.trim()) {
      setLocalError('Versi Rilis wajib diisi.');
      return;
    }
    if (!plannedReleaseDate) {
      setLocalError('Rencana tanggal rilis wajib diisi.');
      return;
    }
    if (!qaCoordinatorId) {
      setLocalError('Pilih koordinator QA terlebih dahulu.');
      return;
    }
    setLocalError(null);
    await onSubmit({
      version: version.trim(),
      environment,
      plannedReleaseDate,
      qaCoordinatorId,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Buat Rilis Produk"
      description="Kelompokkan Feature yang sudah disetujui rilis ke dalam satu catatan Go/No-Go."
      primaryActionLabel="Buat Rilis"
      onPrimaryAction={handleSubmit}
      secondaryActionLabel="Batal"
      isPrimaryLoading={isSubmitting}
      isPrimaryDisabled={qaCoordinators.length === 0}
      size="md"
    >
      <div className="space-y-4">
        {(localError || error) && <Alert tone="error">{localError || error}</Alert>}

        {qaCoordinators.length === 0 && (
          <Alert tone="warning">
            Belum ada anggota QA aktif di Workspace ini. Tambahkan anggota QA untuk memilih
            koordinator Rilis.
          </Alert>
        )}

        <Input
          label="Versi Rilis"
          placeholder="Contoh: v1.2.0"
          value={version}
          onChange={(event) => setVersion(event.target.value)}
          required
          maxLength={80}
        />

        <Select
          label="Environment target"
          value={environment}
          onChange={(event) => setEnvironment(event.target.value as ReleaseEnvironment)}
        >
          {(Object.keys(RELEASE_ENVIRONMENT_LABELS) as ReleaseEnvironment[]).map((key) => (
            <option key={key} value={key}>
              {RELEASE_ENVIRONMENT_LABELS[key]}
            </option>
          ))}
        </Select>

        <Input
          label="Rencana tanggal rilis"
          type="date"
          value={plannedReleaseDate}
          onChange={(event) => setPlannedReleaseDate(event.target.value)}
          required
        />

        <Select
          label="Koordinator QA"
          value={qaCoordinatorId}
          onChange={(event) => setQaCoordinatorId(event.target.value)}
          disabled={qaCoordinators.length === 0}
        >
          {qaCoordinators.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </Select>
      </div>
    </Modal>
  );
};
