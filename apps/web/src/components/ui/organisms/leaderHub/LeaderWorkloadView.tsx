import React, { useMemo, useState } from 'react';
import { RefreshCw, Users } from 'lucide-react';
import {
  LEADER_LOAD_LEVEL_LABEL,
  LEADER_TEAM_AREA_LABEL,
  type LeaderLoadLevel,
  type LeaderTeamAreaKey,
  type LeaderWorkload,
} from '@qlick/contracts';
import { namesText, weekLeftText } from '../../../../features/leader/workloadText';
import { useMediaQuery } from '../../../../lib/hooks/useMediaQuery';
import { Alert } from '../../atoms/Alert';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { Skeleton } from '../../atoms/Skeleton';
import { EmptyState } from '../../molecules/EmptyState';
import { AccessRestricted } from '../AccessRestricted';
import { LoadStatusChip } from './LoadStatusChip';
import { WorkloadGroup } from './WorkloadGroup';
import { WorkloadMemberDialog } from './WorkloadMemberDialog';

/**
 * ROLE-WORKLOAD WL-2 (ADR-056, gambar 6): who needs help this week and why, per role, with the
 * weeks after it. Replaces the single percent table of LEADER-PIPELINE-HUB P8. Advisory only:
 * nothing here moves work, scores, or ranks people.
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
  /** Whose work is open in the dialog. */
  openMemberId?: string | null;
  onOpenMember: (userId: string) => void;
  onCloseMember: () => void;
  onRetry?: () => void;
  onOpenSubtask?: (subtaskId: string) => void;
  onOpenBug?: (bugId: string) => void;
}

/** "Cuti" is a label too, but there is nothing to act on, so it has no button. */
const LEVEL_BUTTONS = ['needs_help', 'full', 'safe'] as const satisfies readonly LeaderLoadLevel[];

/** Next to the Sidebar a table with up to nine columns needs a 1280px screen. */
const NARROW = '(max-width: 1279px)';

const LEVEL_NUMBER: Record<(typeof LEVEL_BUTTONS)[number], string> = {
  needs_help: 'text-rose-700 dark:text-rose-400',
  full: 'text-amber-700 dark:text-amber-400',
  safe: 'text-emerald-700 dark:text-emerald-400',
};

const LoadingSkeleton: React.FC = () => (
  <div aria-busy="true" aria-live="polite" className="space-y-5">
    <span className="sr-only">Memuat beban kerja…</span>
    <div className="grid grid-cols-3 gap-3">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} variant="rectangular" className="h-28" />
      ))}
    </div>
    <Skeleton variant="rectangular" className="h-96" />
  </div>
);

const LevelButtons: React.FC<{
  members: LeaderWorkload['members'];
  level: LeaderLoadLevel | null;
  onChange: (level: LeaderLoadLevel | null) => void;
}> = ({ members, level, onChange }) => (
  <div role="group" aria-label="Saring menurut status" className="grid grid-cols-3 gap-3">
    {LEVEL_BUTTONS.map((key) => {
      const names = members.filter((row) => row.status.level === key).map((row) => row.name);
      const isActive = level === key;
      return (
        <button
          key={key}
          type="button"
          aria-pressed={isActive}
          aria-label={`${LEADER_LOAD_LEVEL_LABEL[key]}: ${names.length} orang`}
          onClick={() => onChange(isActive ? null : key)}
          className={`flex min-w-0 cursor-pointer flex-col justify-start rounded-2xl border bg-white card-lift p-3 text-left shadow-xs hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 sm:p-4 dark:bg-[#1C1A19] ${
            isActive
              ? 'border-stone-900 ring-1 ring-stone-900 dark:border-white dark:ring-white'
              : 'border-stone-200/80 dark:border-stone-800/80'
          }`}
        >
          <span className="hidden sm:block">
            <LoadStatusChip level={key} />
          </span>
          <span
            className={`block text-center text-3xl font-extrabold tabular-nums sm:mt-1 sm:text-left ${LEVEL_NUMBER[key]}`}
          >
            {names.length}
          </span>
          <span className="block text-center text-xs font-semibold text-stone-700 sm:hidden dark:text-stone-300">
            {LEADER_LOAD_LEVEL_LABEL[key]}
          </span>
          <span className="mt-1 hidden text-xs break-words text-stone-500 sm:block dark:text-stone-400">
            {namesText(names)}
          </span>
        </button>
      );
    })}
  </div>
);

export const LeaderWorkloadView: React.FC<LeaderWorkloadViewProps> = ({
  state,
  weekCount,
  onWeekCountChange,
  openMemberId = null,
  onOpenMember,
  onCloseMember,
  onRetry,
  onOpenSubtask,
  onOpenBug,
}) => {
  const [area, setArea] = useState<'all' | LeaderTeamAreaKey>('all');
  const [level, setLevel] = useState<LeaderLoadLevel | null>(null);
  const isNarrow = useMediaQuery(NARROW);

  const data = state.status === 'ready' ? state.data : null;
  const areaOptions = useMemo(
    () => (data ? [...new Set(data.members.map((member) => member.area))] : []),
    [data],
  );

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
  const inArea = ready.members.filter((member) => area === 'all' || member.area === area);
  const shown = inArea.filter((member) => level === null || member.status.level === level);
  const groups = ready.groups
    .map((group) => ({ group, members: shown.filter((member) => member.role === group.role) }))
    .filter(({ members }) => members.length > 0);
  const hasUnmeasuredPlan = shown.some((member) =>
    member.weeks.slice(1).some((week) => week.unmeasuredCount > 0),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-stone-700 dark:text-stone-300">{weekLeftText(ready.thisWeek)}</p>
        <div className="flex gap-2 md:shrink-0">
          <div className="min-w-0 flex-1 md:w-52">
            <Select
              aria-label="Spesialisasi"
              value={area}
              onChange={(event) => setArea(event.target.value as 'all' | LeaderTeamAreaKey)}
            >
              <option value="all">Semua spesialisasi</option>
              {areaOptions.map((key) => (
                <option key={key} value={key}>
                  {LEADER_TEAM_AREA_LABEL[key]}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-32 shrink-0">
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

      {ready.members.length > 0 && (
        <LevelButtons members={inArea} level={level} onChange={setLevel} />
      )}

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]">
          {ready.members.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="Belum ada anggota untuk ditampilkan"
              illustration="workspace"
              description="Developer dan QA muncul di sini, juga Owner, Admin, dan PO yang memegang Subtask."
            />
          ) : (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="Tidak ada anggota yang cocok"
              description="Ubah saringan status atau spesialisasi untuk melihat anggota lain."
            />
          )}
        </div>
      ) : (
        groups.map(({ group, members }) => (
          <WorkloadGroup
            key={group.role}
            group={group}
            members={members}
            isNarrow={isNarrow}
            onOpenMember={onOpenMember}
          />
        ))
      )}

      {ready.members.length > 0 && (
        <div className="space-y-1 text-xs text-stone-500 dark:text-stone-400">
          <p>
            Persen = poin yang belum selesai dibagi kapasitas yang tersisa minggu ini, dari semua
            workspace orang itu. Bug, review, dan Subtask yang dikembalikan QA tidak menaikkan
            persen. Garis di batang menandai batas aman. Saran saja, tidak ada pemindahan tugas
            otomatis.
          </p>
          <p>
            Perlu dibantu = beban di atas 100%, atau ada yang menunggu lebih dari 2 hari kerja: bug
            Critical atau Major, Subtask yang dikembalikan, review, atau retest. Uji ulang = retest
            dan review putaran kedua dan seterusnya yang dikerjakan minggu ini.
          </p>
          {ready.unmeasuredSubtaskCount > 0 && (
            <p className="font-semibold text-stone-900 dark:text-white">
              {ready.unmeasuredSubtaskCount} Subtask belum punya effort, jadi belum diukur
              {hasUnmeasuredPlan ? ' (tanda * di minggu berikutnya)' : ''}.
            </p>
          )}
        </div>
      )}

      <WorkloadMemberDialog
        member={ready.members.find((member) => member.userId === openMemberId) ?? null}
        weeks={ready.weeks}
        onClose={onCloseMember}
        onOpenSubtask={onOpenSubtask}
        onOpenBug={onOpenBug}
      />
    </div>
  );
};
