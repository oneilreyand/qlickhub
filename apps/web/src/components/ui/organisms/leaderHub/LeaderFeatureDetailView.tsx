import React from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import {
  TASK_EFFORT_LABEL,
  type LeaderFeatureDetail,
  type LeaderHealthReasonCode,
  type LeaderSubtaskNote,
  type TaskStatus,
} from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';
import { TaskStatusBadge } from '../../molecules/TaskStatusBadge';
import { AccessRestricted } from '../AccessRestricted';
import { SdlcStageDot } from './SdlcPipelineTable';
import { HEALTH_BADGE, HEALTH_LABEL, pingCooldownLabel } from './labels';
import { SDLC_PIPELINE_STAGES, type SdlcStageState } from './types';

/**
 * LEADER-PIPELINE-HUB P12 (AC-12.1, desain 10): one Feature for a leader. Read only; every
 * action uses an existing endpoint or page, nothing changes automatically (ADR-024).
 */
export type LeaderFeatureDetailState =
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'not_found'; message: string }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: LeaderFeatureDetail };

export interface LeaderFeatureDetailViewProps {
  state: LeaderFeatureDetailState;
  onRetry?: () => void;
  onOpenInTaskHub?: (featureId: string) => void;
  onOpenSubtask?: (subtaskId: string) => void;
  onPingPic?: (blockerId: string) => void;
  /** "Ganti assignee": opens the Subtask the reasons point at (or the Feature in Task Hub). */
  onChangeAssignee?: () => void;
  /** "Ubah jadwal": opens the Feature in Task Hub where its schedule is edited. */
  onChangeSchedule?: () => void;
  pingingBlockerId?: string | null;
  now?: Date;
}

const ROLE_LABEL: Record<NonNullable<LeaderFeatureDetail['feature']['ownerRole']>, string> = {
  owner: 'Owner',
  admin: 'Admin',
  po: 'PO',
  dev: 'Developer',
  qa: 'QA',
};

const AREA_LABEL: Record<string, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  mobile: 'Mobile',
  fullstack: 'Fullstack',
  qa: 'QA',
};

const NOTE: Record<LeaderSubtaskNote, { label: string; className: string } | null> = {
  blocked: {
    label: 'Terhambat',
    className: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  late: {
    label: 'Telat',
    className: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  unscheduled: {
    label: 'Tanpa jadwal',
    className:
      'border border-dashed border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-300',
  },
  done: {
    label: 'Selesai',
    className: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  none: null,
};

/** Reasons that make a Feature "Terhambat" (ADR-045); the rest only put it at risk. */
const BLOCKING_REASONS = new Set<LeaderHealthReasonCode>(['open_blocker', 'stage_held']);

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const formatDate = (iso: string) => dateFormatter.format(new Date(`${iso}T00:00:00Z`));

const schedule = (start: string | null, due: string | null) =>
  start && due ? `${formatDate(start)} – ${formatDate(due)}` : 'Belum dijadwalkan';

const LoadingSkeleton: React.FC = () => (
  <div aria-busy="true" aria-live="polite" className="space-y-5">
    <Skeleton variant="rectangular" className="h-20" />
    <Skeleton variant="rectangular" className="h-28" />
    <Skeleton variant="rectangular" className="h-80" />
  </div>
);

export const LeaderFeatureDetailView: React.FC<LeaderFeatureDetailViewProps> = ({
  state,
  onRetry,
  onOpenInTaskHub,
  onOpenSubtask,
  onPingPic,
  onChangeAssignee,
  onChangeSchedule,
  pingingBlockerId = null,
  now = new Date(),
}) => {
  if (state.status === 'loading') return <LoadingSkeleton />;
  if (state.status === 'denied') {
    return (
      <AccessRestricted
        title="Leader Hub khusus Owner dan Admin"
        description="Anda belum menjadi Owner atau Admin di workspace mana pun. Minta Owner workspace menambahkan peran Anda."
      />
    );
  }
  if (state.status === 'not_found' || state.status === 'error') {
    return (
      <div className="space-y-3">
        <Alert
          tone={state.status === 'error' ? 'error' : 'warning'}
          title={
            state.status === 'error' ? 'Detail Feature gagal dimuat' : 'Feature tidak ditemukan'
          }
        >
          {state.message}
        </Alert>
        <div className="flex gap-2">
          <Link
            to="/leader-hub"
            className="text-sm font-semibold text-stone-900 underline dark:text-white"
          >
            Kembali ke Leader Hub
          </Link>
          {state.status === 'error' && onRetry && (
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
      </div>
    );
  }

  const { feature, reasons, subtasks, openBlockers } = state.data;
  // One Ping button per PIC; the oldest open blocker of that PIC is pinged.
  const pingTargets = [
    ...new Map(openBlockers.map((blocker) => [blocker.picUserId, blocker])).values(),
  ];
  const subtitle = [
    feature.workspaceName,
    feature.ownerName
      ? `${feature.ownerRole ? `${ROLE_LABEL[feature.ownerRole]} ` : ''}${feature.ownerName}`
      : null,
    feature.targetDate ? `target rilis ${formatDate(feature.targetDate)}` : null,
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 items-center gap-1 text-sm text-stone-500 dark:text-stone-400"
      >
        <Link to="/leader-hub" className="shrink-0 text-stone-900 underline dark:text-white">
          Leader Hub
        </Link>
        <span aria-hidden="true">›</span>
        <span className="truncate">{feature.title}</span>
      </nav>

      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-black tracking-tight text-stone-900 sm:text-3xl dark:text-white">
            {feature.title}
          </h1>
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-stone-500 dark:text-stone-400">
            <span>{subtitle.join(' · ')}</span>
            <Badge variant={HEALTH_BADGE[feature.health]} size="sm">
              {HEALTH_LABEL[feature.health]}
            </Badge>
          </p>
        </div>
        {onOpenInTaskHub && (
          <Button
            variant="outline"
            className="min-h-[44px] md:shrink-0"
            onClick={() => onOpenInTaskHub(feature.id)}
          >
            Buka di Task Hub
          </Button>
        )}
      </header>

      <section
        aria-label="Tahap SDLC"
        className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
      >
        <ol className="grid grid-cols-3 gap-x-2 gap-y-4 md:grid-cols-9">
          {SDLC_PIPELINE_STAGES.map((stage) => {
            const cell = (feature.stages[stage.key] ?? { state: 'untracked' }) as SdlcStageState;
            const current = stage.key === feature.currentStage;
            const held = cell.state === 'held';
            return (
              <li key={stage.key} className="flex flex-col items-center gap-1 text-center">
                <SdlcStageDot stageLabel={stage.label} stage={cell} />
                <span
                  className={`text-xs font-semibold ${held ? 'text-rose-700 dark:text-rose-400' : 'text-stone-900 dark:text-white'}`}
                >
                  {stage.label}
                </span>
                {current && feature.currentStageSince && (cell.state === 'active' || held) && (
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                    {formatDate(feature.currentStageSince)} · {cell.days} hari
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <section
          aria-labelledby="leader-feature-why"
          className="h-fit rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
        >
          <h2 id="leader-feature-why" className="text-lg font-bold text-stone-900 dark:text-white">
            {feature.health === 'on_track' ? 'Kenapa aman' : 'Kenapa terhambat'}
          </h2>
          {reasons.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
              Tidak ada sinyal risiko untuk Feature ini.
            </p>
          ) : (
            <ol className="mt-3 space-y-2.5">
              {reasons.map((reason, index) => (
                <li key={`${reason.code}-${index}`} className="flex gap-2.5 text-sm">
                  <span
                    aria-hidden="true"
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-md text-xs font-bold ${
                      BLOCKING_REASONS.has(reason.code)
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="text-stone-800 dark:text-stone-200">{reason.message}</span>
                </li>
              ))}
            </ol>
          )}

          {(pingTargets.length > 0 || onChangeSchedule || onChangeAssignee) && (
            <div className="mt-4 border-t border-stone-100 pt-4 dark:border-stone-800">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-white">
                Tindakan (kamu yang memutuskan)
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {onPingPic &&
                  pingTargets.map((blocker) => {
                    const cooldownUntil = pingCooldownLabel(blocker.nextPingAvailableAt, now);
                    return (
                      <Button
                        key={blocker.id}
                        variant="outline"
                        size="sm"
                        disabled={Boolean(cooldownUntil) || pingingBlockerId !== null}
                        isLoading={pingingBlockerId === blocker.id}
                        title={
                          cooldownUntil ? `Bisa di-ping lagi pukul ${cooldownUntil}` : undefined
                        }
                        onClick={() => onPingPic(blocker.id)}
                      >
                        Ping {blocker.picName}
                      </Button>
                    );
                  })}
                {onChangeSchedule && (
                  <Button variant="outline" size="sm" onClick={onChangeSchedule}>
                    Ubah jadwal
                  </Button>
                )}
                {onChangeAssignee && (
                  <Button variant="outline" size="sm" onClick={onChangeAssignee}>
                    Ganti assignee
                  </Button>
                )}
              </div>
              <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
                Tidak ada perubahan otomatis. Ubah jadwal dan Ganti assignee membuka halaman kerja
                yang sudah ada; setiap perubahan tercatat di aktivitas Feature.
              </p>
            </div>
          )}
        </section>

        <section
          aria-labelledby="leader-feature-subtasks"
          className="min-w-0 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
        >
          <h2
            id="leader-feature-subtasks"
            className="p-5 text-lg font-bold text-stone-900 dark:text-white"
          >
            Subtask ({subtasks.length})
          </h2>
          {subtasks.length === 0 ? (
            <p className="border-t border-stone-100 px-5 py-6 text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
              Feature ini belum punya Subtask.
            </p>
          ) : (
            <div
              className="relative overflow-x-auto"
              tabIndex={0}
              aria-label="Tabel Subtask, geser untuk melihat semua kolom"
            >
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  <tr>
                    <th scope="col" className="px-5 py-2 font-medium">
                      Subtask
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Area · assignee
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Effort
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Jadwal
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-2 font-medium">
                      Keterangan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
                  {subtasks.map((subtask) => {
                    const note = NOTE[subtask.note];
                    const area = subtask.deliveryArea
                      ? (AREA_LABEL[subtask.deliveryArea] ?? subtask.deliveryArea)
                      : null;
                    return (
                      <tr key={subtask.id}>
                        <th scope="row" className="max-w-56 px-5 py-3 font-normal">
                          {onOpenSubtask ? (
                            <button
                              type="button"
                              onClick={() => onOpenSubtask(subtask.id)}
                              className="line-clamp-2 text-left font-semibold text-stone-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white"
                            >
                              {subtask.title}
                            </button>
                          ) : (
                            <span className="line-clamp-2 font-semibold text-stone-900 dark:text-white">
                              {subtask.title}
                            </span>
                          )}
                        </th>
                        <td className="px-3 py-3 text-stone-700 dark:text-stone-300">
                          {[area, subtask.assigneeName ?? 'Belum ada assignee']
                            .filter(Boolean)
                            .join(' · ')}
                        </td>
                        <td className="px-3 py-3 font-semibold text-stone-700 dark:text-stone-300">
                          {subtask.effort ? TASK_EFFORT_LABEL[subtask.effort] : '—'}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-stone-700 dark:text-stone-300">
                          {schedule(subtask.startDate, subtask.dueDate)}
                        </td>
                        <td className="px-3 py-3">
                          <TaskStatusBadge state={subtask.status as TaskStatus} size="sm" />
                        </td>
                        <td className="px-5 py-3">
                          {note ? (
                            <span
                              className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${note.className}`}
                            >
                              {note.label}
                            </span>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
