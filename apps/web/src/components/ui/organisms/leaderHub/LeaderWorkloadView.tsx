import React, { useMemo, useState } from 'react';
import { RefreshCw, Users } from 'lucide-react';
import {
  LEADER_TEAM_AREA_LABEL,
  TASK_EFFORT_LABEL,
  type LeaderTeamAreaKey,
  type LeaderWorkload,
  type LeaderWorkloadMember,
  type TaskStatus,
} from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Avatar } from '../../atoms/Avatar';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { Skeleton } from '../../atoms/Skeleton';
import { EmptyState } from '../../molecules/EmptyState';
import { Modal } from '../../molecules/Modal';
import { TaskStatusBadge } from '../../molecules/TaskStatusBadge';
import { AccessRestricted } from '../AccessRestricted';
import { WORKLOAD_LEVEL_CLASS, WORKLOAD_LEVEL_LABEL, workloadLevel } from './labels';

/**
 * LEADER-PIPELINE-HUB P8 (AC-8.1, AC-8.2, desain 06): weekly load per member, points still left vs
 * capacity still left (ROLE-WORKLOAD, ADR-056). Advisory only — nothing here moves work.
 */
export type LeaderWorkloadState =
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: LeaderWorkload };

export interface LeaderWorkloadViewProps {
  state: LeaderWorkloadState;
  weekCount: 4 | 8;
  onWeekCountChange: (weeks: 4 | 8) => void;
  onRetry?: () => void;
  onOpenSubtask?: (subtaskId: string) => void;
}

const weekFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const formatDate = (isoDate: string) => weekFormatter.format(new Date(`${isoDate}T00:00:00Z`));

/** What the percent leaves out, so a low number is never read as "nothing to do". */
const leftOutLabels = (cell: LeaderWorkloadMember['weeks'][number]) => [
  ...(cell.unmeasuredCount ? [`${cell.unmeasuredCount} subtask belum diukur`] : []),
  ...(cell.waitingForDeveloperCount
    ? [`${cell.waitingForDeveloperCount} subtask menunggu Developer`]
    : []),
];

const LoadingSkeleton: React.FC = () => (
  <div aria-busy="true" aria-live="polite" className="space-y-5">
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} variant="rectangular" className="h-24" />
      ))}
    </div>
    <Skeleton variant="rectangular" className="h-96" />
  </div>
);

const AreaCards: React.FC<{ areas: LeaderWorkload['areas'] }> = ({ areas }) => (
  <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
    {areas.map((area) => {
      const over = area.percent > 100;
      return (
        <li
          key={area.key}
          className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
        >
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-stone-900 dark:text-white">{area.label}</span>
            <span
              className={`tabular-nums font-semibold ${over ? 'text-rose-700 dark:text-rose-400' : 'text-stone-900 dark:text-white'}`}
            >
              {area.percent}%
            </span>
          </div>
          <div
            role="meter"
            aria-label={`Beban ${area.label} minggu ini`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={area.percent}
            aria-valuetext={`${area.percent}% dari kapasitas${over ? ', melebihi kapasitas' : ''}`}
            className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
          >
            <div
              className={`h-full rounded-full ${over ? 'bg-rose-700 dark:bg-rose-500' : 'bg-[#141413] dark:bg-stone-200'}`}
              style={{ width: `${Math.min(area.percent, 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
            {over ? 'melebihi kapasitas' : 'dalam kapasitas'}
          </p>
        </li>
      );
    })}
  </ul>
);

const LoadCell: React.FC<{ cell: LeaderWorkloadMember['weeks'][number]; name: string }> = ({
  cell,
  name,
}) => {
  const week = formatDate(cell.weekFrom);
  if (cell.onLeave) {
    return (
      <span
        aria-label={`${name}, minggu ${week}: cuti`}
        className="inline-flex min-w-[4.5rem] justify-center rounded-lg px-2 py-1 text-xs font-medium text-stone-600 dark:text-stone-300"
      >
        Cuti
      </span>
    );
  }
  const level = workloadLevel(cell.percent);
  const leftOut = leftOutLabels(cell);
  return (
    <span
      title={[WORKLOAD_LEVEL_LABEL[level], ...leftOut].join(' · ')}
      aria-label={[
        `${name}, minggu ${week}: ${cell.percent}% (${WORKLOAD_LEVEL_LABEL[level]})`,
        ...leftOut,
      ].join(', ')}
      className={`inline-flex min-w-[4.5rem] justify-center rounded-lg px-2 py-1 text-sm font-semibold tabular-nums ${WORKLOAD_LEVEL_CLASS[level]}`}
    >
      {cell.percent}%{leftOut.length > 0 && <span aria-hidden="true">*</span>}
    </span>
  );
};

const SubtaskList: React.FC<{
  member: LeaderWorkloadMember;
  onOpenSubtask?: (subtaskId: string) => void;
}> = ({ member, onOpenSubtask }) => (
  <div className="space-y-3">
    {member.subtasks.length === 0 ? (
      <p className="text-sm text-stone-500 dark:text-stone-400">
        Tidak ada kerjaan terjadwal atau lewat tenggat di rentang ini pada workspace yang kamu
        pimpin.
      </p>
    ) : (
      <ul className="divide-y divide-stone-100 dark:divide-stone-800">
        {member.subtasks.map((subtask) => (
          <li key={subtask.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              {onOpenSubtask ? (
                <button
                  type="button"
                  onClick={() => onOpenSubtask(subtask.id)}
                  className="text-left text-sm font-semibold text-stone-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white"
                >
                  {subtask.title}
                </button>
              ) : (
                <span className="text-sm font-semibold text-stone-900 dark:text-white">
                  {subtask.title}
                </span>
              )}
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {subtask.featureTitle} · {subtask.workspaceName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
              <span className="tabular-nums">
                {formatDate(subtask.startDate)} – {formatDate(subtask.dueDate)}
              </span>
              {subtask.isOverdue && (
                <span className="rounded-md bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  Lewat tenggat
                </span>
              )}
              <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-semibold dark:bg-stone-800">
                {subtask.effort ? TASK_EFFORT_LABEL[subtask.effort] : 'Tanpa effort'}
              </span>
              <TaskStatusBadge state={subtask.status as TaskStatus} size="sm" />
            </div>
          </li>
        ))}
      </ul>
    )}
    {member.otherWorkspaceSubtaskCount > 0 && (
      <p className="text-xs text-stone-500 dark:text-stone-400">
        {member.otherWorkspaceSubtaskCount} kerjaan lain di workspace yang tidak kamu pimpin ikut
        dihitung, tetapi tidak ditampilkan.
      </p>
    )}
  </div>
);

export const LeaderWorkloadView: React.FC<LeaderWorkloadViewProps> = ({
  state,
  weekCount,
  onWeekCountChange,
  onRetry,
  onOpenSubtask,
}) => {
  const [area, setArea] = useState<'all' | LeaderTeamAreaKey>('all');
  const [openMemberId, setOpenMemberId] = useState<string | null>(null);

  const data = state.status === 'ready' ? state.data : null;
  const areaOptions = useMemo(
    () => (data ? [...new Set(data.members.map((member) => member.area))] : []),
    [data],
  );
  const members = useMemo(
    () => (data ? data.members.filter((member) => area === 'all' || member.area === area) : []),
    [data, area],
  );
  const openMember = data?.members.find((member) => member.userId === openMemberId) ?? null;

  if (state.status === 'loading') return <LoadingSkeleton />;
  if (state.status === 'denied') {
    return (
      <AccessRestricted
        title="Leader Hub khusus Owner dan Admin"
        description="Anda belum menjadi Owner atau Admin di workspace mana pun. Minta Owner workspace menambahkan peran Anda."
      />
    );
  }
  if (state.status === 'error') {
    return (
      <div className="space-y-3">
        <Alert tone="error" title="Beban kerja gagal dimuat">
          {state.message}
        </Alert>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={onRetry}
          >
            Coba lagi
          </Button>
        )}
      </div>
    );
  }

  const ready = state.data;
  const waitingForDeveloper = ready.members.reduce(
    (sum, member) => sum + (member.weeks[0]?.waitingForDeveloperCount ?? 0),
    0,
  );

  return (
    <div className="space-y-5">
      {ready.areas.length > 0 && <AreaCards areas={ready.areas} />}

      <section
        aria-labelledby="leader-workload-title"
        className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
      >
        <div className="flex flex-col gap-3 p-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2
              id="leader-workload-title"
              className="text-lg font-bold text-stone-900 dark:text-white"
            >
              Beban anggota per minggu
            </h2>
            <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
              Poin yang belum selesai dibagi kapasitas yang tersisa, semua workspace. Kerjaan yang
              lewat tenggat ikut dihitung; yang sudah dikirim ke QA tidak. Saran saja, tidak ada
              pemindahan tugas otomatis.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">
            <div className="w-full min-[420px]:w-52">
              <Select
                aria-label="Spesialisasi"
                value={area}
                onChange={(event) => setArea(event.target.value as 'all' | LeaderTeamAreaKey)}
              >
                <option value="all">Spesialisasi: Semua</option>
                {areaOptions.map((key) => (
                  <option key={key} value={key}>
                    {LEADER_TEAM_AREA_LABEL[key]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-full min-[420px]:w-36">
              <Select
                aria-label="Jumlah minggu"
                value={String(weekCount)}
                onChange={(event) => onWeekCountChange(Number(event.target.value) as 4 | 8)}
              >
                <option value="4">4 minggu</option>
                <option value="8">8 minggu</option>
              </Select>
            </div>
          </div>
        </div>

        {members.length === 0 ? (
          <div className="border-t border-stone-100 p-5 dark:border-stone-800">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="Belum ada anggota untuk ditampilkan"
              description="Anggota delivery muncul di sini, juga Owner/Admin dan PO yang membawa kerjaan di rentang ini."
            />
          </div>
        ) : (
          <div
            // `relative` keeps the absolutely positioned sr-only header inside the scroll box,
            // otherwise it widens the page on phones.
            className="relative overflow-x-auto"
            tabIndex={0}
            aria-label="Tabel beban anggota, geser untuk melihat semua minggu"
          >
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs font-medium text-stone-500 dark:text-stone-400">
                <tr>
                  <th scope="col" className="px-5 py-2 font-medium">
                    Anggota
                  </th>
                  {ready.weeks.map((week) => (
                    <th
                      key={week.from}
                      scope="col"
                      className="px-2 py-2 text-center font-medium whitespace-nowrap"
                    >
                      {formatDate(week.from)}
                    </th>
                  ))}
                  <th scope="col" className="px-5 py-2">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
                {members.map((member) => (
                  <tr key={member.userId}>
                    <th scope="row" className="px-5 py-3 font-normal">
                      <div className="flex items-center gap-3">
                        <Avatar name={member.name} size="md" />
                        <div className="min-w-0">
                          <span className="block truncate font-semibold text-stone-900 dark:text-white">
                            {member.name}
                          </span>
                          <span className="block text-xs text-stone-500 dark:text-stone-400">
                            {LEADER_TEAM_AREA_LABEL[member.area]} · {member.workspaceCount}{' '}
                            workspace
                          </span>
                        </div>
                      </div>
                    </th>
                    {member.weeks.map((cell) => (
                      <td key={cell.weekFrom} className="px-2 py-3 text-center">
                        <LoadCell cell={cell} name={member.name} />
                      </td>
                    ))}
                    <td className="px-5 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOpenMemberId(member.userId)}
                        aria-label={`Lihat kerjaan ${member.name}`}
                      >
                        Lihat kerjaan
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-stone-100 px-5 py-3 text-xs text-stone-600 sm:flex-row sm:items-center sm:justify-between dark:border-stone-800 dark:text-stone-400">
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Legenda beban">
            {(['light', 'balanced', 'over'] as const).map((level) => (
              <li key={level} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 rounded ${WORKLOAD_LEVEL_CLASS[level]}`}
                />
                {WORKLOAD_LEVEL_LABEL[level]}{' '}
                {level === 'light' ? '< 40%' : level === 'balanced' ? '40–100%' : '> 100%'}
              </li>
            ))}
          </ul>
          {(ready.unmeasuredSubtaskCount > 0 || waitingForDeveloper > 0) && (
            <div className="space-y-1">
              {ready.unmeasuredSubtaskCount > 0 && (
                <p>
                  <span className="font-semibold text-stone-900 dark:text-white">
                    {ready.unmeasuredSubtaskCount} subtask belum punya effort
                  </span>{' '}
                  — beban belum diukur (tanda *)
                </p>
              )}
              {waitingForDeveloper > 0 && (
                <p>
                  <span className="font-semibold text-stone-900 dark:text-white">
                    {waitingForDeveloper} subtask QA menunggu Developer
                  </span>{' '}
                  — belum dihitung minggu ini (tanda *)
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      <Modal
        isOpen={openMember !== null}
        onClose={() => setOpenMemberId(null)}
        title={openMember ? `Kerjaan ${openMember.name}` : 'Kerjaan'}
        description={
          ready.weeks.length
            ? `${formatDate(ready.weeks[0].from)} – ${formatDate(ready.weeks[ready.weeks.length - 1].to)}`
            : undefined
        }
        secondaryActionLabel="Tutup"
        size="lg"
      >
        {openMember && <SubtaskList member={openMember} onOpenSubtask={onOpenSubtask} />}
      </Modal>
    </div>
  );
};
