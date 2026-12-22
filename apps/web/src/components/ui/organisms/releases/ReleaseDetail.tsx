import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import {
  BUG_SEVERITY_KPI_LABELS,
  RELEASE_ENVIRONMENT_LABELS,
  RELEASE_STATUS_LABELS,
  type RecordReleaseQaDecisionInput,
  type RecordReleaseReleasedInput,
  type ReleaseDetail as ReleaseDetailData,
} from '@qlick/contracts';
import type { EligibleReleaseFeatureOption } from '../../../../lib/api/releaseService';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Checkbox } from '../../atoms/Checkbox';
import { Select } from '../../atoms/Select';
import { Tabs } from '../../molecules/Tabs';
import { ReleaseDecisionPanel } from './ReleaseDecisionPanel';

export interface ReleaseDetailProps {
  release: ReleaseDetailData;
  currentUserId: string | null;
  userRole: string;
  eligibleFeatures: EligibleReleaseFeatureOption[];
  isBusy: boolean;
  onAddFeature: (featureTaskId: string) => Promise<void> | void;
  onRemoveFeature: (featureTaskId: string) => Promise<void> | void;
  onRecordQaDecision: (input: RecordReleaseQaDecisionInput) => Promise<void> | void;
  onRecordPoApproval: () => Promise<void> | void;
  onMarkReleased: (input: RecordReleaseReleasedInput) => Promise<void> | void;
  onCancelRelease: () => Promise<void> | void;
}

const STATUS_BADGE_VARIANTS = {
  draft: 'draft',
  decided: 'review',
  released: 'passed',
  cancelled: 'neutral',
} as const;

export const ReleaseDetail: React.FC<ReleaseDetailProps> = ({
  release,
  currentUserId,
  userRole,
  eligibleFeatures,
  isBusy,
  onAddFeature,
  onRemoveFeature,
  onRecordQaDecision,
  onRecordPoApproval,
  onMarkReleased,
  onCancelRelease,
}) => {
  const role = userRole.toLowerCase();
  const canManageDraft = (role === 'owner' || role === 'admin' || role === 'qa') && release.status === 'draft';
  const canCancel =
    (role === 'owner' || role === 'admin' || role === 'qa') &&
    (release.status === 'draft' || release.status === 'decided');

  const [activeTab, setActiveTab] = useState<'features' | 'bugs'>('features');
  const [selectedFeatureId, setSelectedFeatureId] = useState('');
  const [onlyPendingFollowUp, setOnlyPendingFollowUp] = useState(false);

  const availableToAdd = useMemo(() => {
    const existing = new Set(release.features.map((item) => item.featureTaskId));
    return eligibleFeatures.filter((option) => !existing.has(option.id));
  }, [eligibleFeatures, release.features]);

  const filteredBugs = useMemo(
    () =>
      onlyPendingFollowUp
        ? release.productionBugs.filter((bug) => bug.needsFollowUp)
        : release.productionBugs,
    [release.productionBugs, onlyPendingFollowUp],
  );

  const handleAdd = async () => {
    const targetId = selectedFeatureId || availableToAdd[0]?.id;
    if (!targetId) return;
    await onAddFeature(targetId);
    setSelectedFeatureId('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/releases"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 sm:min-h-0 dark:text-stone-400 dark:hover:text-stone-100"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke daftar Rilis
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              {release.version}
            </h1>
            <Badge variant={STATUS_BADGE_VARIANTS[release.status]}>
              {RELEASE_STATUS_LABELS[release.status]}
            </Badge>
            <Badge variant="info">{RELEASE_ENVIRONMENT_LABELS[release.environment]}</Badge>
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Rencana {release.plannedReleaseDate} · Koordinator QA: {release.qaCoordinator.name}
          </p>
        </div>

        {canCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isBusy}
            onClick={onCancelRelease}
          >
            Batalkan Rilis
          </Button>
        )}
      </div>

      <ReleaseDecisionPanel
        release={release}
        currentUserId={currentUserId}
        userRole={userRole}
        isBusy={isBusy}
        onRecordQaDecision={onRecordQaDecision}
        onRecordPoApproval={onRecordPoApproval}
        onMarkReleased={onMarkReleased}
      />

      <Tabs
        ariaLabel="Detail Rilis"
        activeTabId={activeTab}
        onChange={(id) => setActiveTab(id as 'features' | 'bugs')}
        tabs={[
          { id: 'features', label: 'Fitur', count: release.features.length },
          {
            id: 'bugs',
            label: 'Bug produksi ≤30 hari',
            count: release.productionBugs.length,
          },
        ]}
      />

      {activeTab === 'features' ? (
        <Card className="p-4 sm:p-5 space-y-4">
          {canManageDraft && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Select
                  label="Tambah Feature berkeputusan rilis disetujui"
                  value={selectedFeatureId || availableToAdd[0]?.id || ''}
                  onChange={(event) => setSelectedFeatureId(event.target.value)}
                  disabled={availableToAdd.length === 0 || isBusy}
                >
                  {availableToAdd.length > 0 ? (
                    availableToAdd.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))
                  ) : (
                    <option value="">Tidak ada Feature siap ditambahkan</option>
                  )}
                </Select>
              </div>
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={availableToAdd.length === 0 || isBusy}
                onClick={handleAdd}
                className="min-h-[44px] sm:min-h-[38px]"
              >
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Tambah Feature
              </Button>
            </div>
          )}

          {release.features.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
              Belum ada fitur. Tambahkan Feature yang sudah disetujui rilis.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800 dark:text-stone-400">
                  <tr>
                    <th className="py-2 pr-4">Feature</th>
                    <th className="py-2 pr-4">Keputusan Rilis</th>
                    <th className="py-2 pr-4">Readiness</th>
                    <th className="py-2 pr-4">Bug prod</th>
                    {canManageDraft && <th className="py-2 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {release.features.map((feature) => (
                    <tr key={feature.featureTaskId}>
                      <td className="py-3 pr-4 font-medium">
                        <Link
                          to={`/work/features/${feature.featureTaskId}`}
                          className="text-stone-900 hover:underline dark:text-stone-100"
                        >
                          {feature.title}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-stone-600 dark:text-stone-300">
                        {feature.approvedDecisionAt
                          ? `Disetujui ${feature.approvedDecisionAt.slice(0, 10)}`
                          : '—'}
                      </td>
                      <td className="py-3 pr-4">
                        {feature.readinessPassed === true ? (
                          <Badge variant="passed">Siap</Badge>
                        ) : feature.readinessPassed === false ? (
                          <Badge variant="review">Dengan catatan</Badge>
                        ) : (
                          <Badge variant="neutral">—</Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-stone-700 dark:text-stone-300">
                        {feature.productionBugCount}
                      </td>
                      {canManageDraft && (
                        <td className="py-3 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            aria-label={`Lepas ${feature.title}`}
                            onClick={() => onRemoveFeature(feature.featureTaskId)}
                          >
                            <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Kontrol: belum ditindaklanjuti{' '}
              <strong className="text-stone-900 dark:text-stone-100">
                {release.controls.pendingFollowUpCount}
              </strong>{' '}
              · fixed belum lolos retest{' '}
              <strong className="text-stone-900 dark:text-stone-100">
                {release.controls.fixedNotVerifiedCount}
              </strong>
            </p>
            <Checkbox
              label="Belum ditindaklanjuti saja"
              checked={onlyPendingFollowUp}
              onChange={(event) => setOnlyPendingFollowUp(event.target.checked)}
            />
          </div>

          {filteredBugs.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
              Tidak ada bug produksi dalam jendela 30 hari untuk filter ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800 dark:text-stone-400">
                  <tr>
                    <th className="py-2 pr-3">Hari ke-</th>
                    <th className="py-2 pr-3">Bug</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2 pr-3">Scope</th>
                    <th className="py-2 pr-3">Tindak lanjut</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {filteredBugs.map((bug) => (
                    <tr key={bug.id}>
                      <td className="py-3 pr-3 tabular-nums text-stone-600 dark:text-stone-300">
                        {bug.daysSinceRelease === null ? '—' : bug.daysSinceRelease}
                      </td>
                      <td className="py-3 pr-3 font-medium">
                        <Link
                          to={`/work/bugs/${bug.id}`}
                          className="text-stone-900 hover:underline dark:text-stone-100"
                        >
                          {bug.title}
                        </Link>
                        <p className="text-xs font-normal text-stone-500 dark:text-stone-400">
                          {bug.featureTitle}
                        </p>
                      </td>
                      <td className="py-3 pr-3">{BUG_SEVERITY_KPI_LABELS[bug.severity]}</td>
                      <td className="py-3 pr-3">
                        {bug.scope === 'in_scope'
                          ? 'In'
                          : bug.scope === 'out_of_scope'
                            ? 'Out'
                            : 'Belum ditentukan'}
                      </td>
                      <td className="py-3 pr-3">
                        {bug.needsFollowUp ? (
                          <Badge variant="review">Belum lengkap</Badge>
                        ) : (
                          <Badge variant="passed">Lengkap</Badge>
                        )}
                      </td>
                      <td className="py-3">
                        <Badge variant="neutral">{bug.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
