import React from 'react';
import type { LeaderQualityBoard, LeaderQualityFeatureRow } from '@qlick/contracts';
import { Card } from '../../atoms/Card';
import { qualityStageLabel } from './labels';

/**
 * LEADER-PIPELINE-HUB P10 (AC-10.1, AC-10.2, desain 08): quality for the chosen period, per team
 * and per Feature. There is deliberately no per-person view (no individual ranking).
 */
export interface LeaderQualityBoardViewProps {
  board: LeaderQualityBoard;
  onOpenFeature?: (featureId: string) => void;
}

const percent = (value: number | null) =>
  value === null ? '—' : `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const weekLabel = (weekStart: string) => dateFormatter.format(new Date(`${weekStart}T00:00:00Z`));
function firstPassHint(firstPass: LeaderQualityBoard['firstPass']): string {
  const missing =
    firstPass.withoutHistory > 0 ? ` · ${firstPass.withoutHistory} tanpa riwayat status` : '';
  if (firstPass.of === 0) {
    return firstPass.withoutHistory > 0
      ? `Belum bisa dinilai${missing}`
      : 'Belum ada Subtask selesai pada periode ini';
  }
  return `${firstPass.count} dari ${firstPass.of} Subtask tanpa revisi${missing}`;
}

const StatCard: React.FC<{
  label: string;
  value: string;
  hint: string;
  tone?: 'default' | 'danger' | 'warning' | 'success';
}> = ({ label, value, hint, tone = 'default' }) => {
  const toneClass = {
    default: 'text-stone-900 dark:text-white',
    danger: 'text-rose-700 dark:text-rose-400',
    warning: 'text-amber-700 dark:text-amber-400',
    success: 'text-emerald-700 dark:text-emerald-400',
  }[tone];
  return (
    <Card className="space-y-1 p-4">
      <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</p>
      <p className={`text-2xl font-black ${toneClass}`}>{value}</p>
      <p className="text-[11px] text-stone-500 dark:text-stone-400">{hint}</p>
    </Card>
  );
};

const BugsPerWeek: React.FC<{ weeks: LeaderQualityBoard['bugsByWeek'] }> = ({ weeks }) => {
  const max = Math.max(0, ...weeks.flatMap((week) => [week.staging, week.production]));
  const height = (count: number) =>
    `${max > 0 ? Math.max(count > 0 ? 3 : 0, (count / max) * 96) : 0}px`;
  return (
    <Card className="min-w-0 space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-stone-900 dark:text-white">Bug per minggu</h3>
        <ul className="flex gap-3 text-[11px] text-stone-600 dark:text-stone-400">
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-sm bg-stone-800 dark:bg-stone-300"
            />
            Staging
          </li>
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-sm bg-rose-600 dark:bg-rose-400"
            />
            Production
          </li>
        </ul>
      </div>
      {weeks.length === 0 || max === 0 ? (
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Tidak ada bug yang dilaporkan pada periode ini.
        </p>
      ) : (
        <ul className="flex h-32 items-end gap-2 overflow-x-auto">
          {weeks.map((week) => (
            <li
              key={week.weekStart}
              className="flex min-w-10 flex-1 flex-col items-center justify-end gap-1"
            >
              <span
                role="img"
                aria-label={`Minggu ${weekLabel(week.weekStart)}: ${week.staging} staging, ${week.production} production`}
                className="flex items-end gap-1"
              >
                <span
                  className="block w-3.5 rounded-t-sm bg-stone-800 sm:w-4 dark:bg-stone-300"
                  style={{ height: height(week.staging) }}
                />
                <span
                  className="block w-3.5 rounded-t-sm bg-rose-600 sm:w-4 dark:bg-rose-400"
                  style={{ height: height(week.production) }}
                />
              </span>
              <span className="whitespace-nowrap text-[10px] text-stone-500 dark:text-stone-400">
                {weekLabel(week.weekStart)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

const PerFeatureTable: React.FC<{
  rows: LeaderQualityFeatureRow[];
  onOpenFeature?: (featureId: string) => void;
}> = ({ rows, onOpenFeature }) => (
  <section
    aria-labelledby="leader-quality-features"
    className="min-w-0 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
  >
    <div className="p-5 pb-3">
      <h3 id="leader-quality-features" className="text-sm font-bold text-stone-900 dark:text-white">
        Per Feature
      </h3>
      <p className="text-xs text-stone-500 dark:text-stone-400">
        Dilihat per Feature, bukan per orang — tidak ada peringkat individu.
      </p>
    </div>
    {rows.length === 0 ? (
      <p className="border-t border-stone-100 px-5 py-6 text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
        Belum ada Feature dengan bug pada periode ini.
      </p>
    ) : (
      <div
        className="relative overflow-x-auto"
        tabIndex={0}
        aria-label="Tabel kualitas per Feature, geser untuk melihat semua kolom"
      >
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="text-xs text-stone-500 dark:text-stone-400">
            <tr>
              <th scope="col" className="px-5 py-2 font-medium">
                Feature
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Workspace
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Bug staging
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Bug production
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Reopen
              </th>
              <th scope="col" className="px-5 py-2 font-medium">
                Tahap
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
            {rows.map((row) => (
              <tr key={row.featureId}>
                <th scope="row" className="max-w-56 px-5 py-3 font-normal">
                  {onOpenFeature ? (
                    <button
                      type="button"
                      onClick={() => onOpenFeature(row.featureId)}
                      className="line-clamp-2 text-left font-semibold text-stone-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white"
                    >
                      {row.title}
                    </button>
                  ) : (
                    <span className="line-clamp-2 font-semibold text-stone-900 dark:text-white">
                      {row.title}
                    </span>
                  )}
                </th>
                <td className="max-w-40 px-3 py-3 text-stone-700 dark:text-stone-300">
                  <span className="line-clamp-2">{row.workspaceName}</span>
                </td>
                <td className="px-3 py-3 text-right text-stone-800 tabular-nums dark:text-stone-200">
                  {row.stagingBugs}
                </td>
                <td
                  className={`px-3 py-3 text-right font-semibold tabular-nums ${
                    row.productionBugs > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-stone-800 dark:text-stone-200'
                  }`}
                >
                  {row.productionBugs}
                </td>
                <td className="px-3 py-3 text-right text-stone-800 tabular-nums dark:text-stone-200">
                  {row.reopenedBugs}
                </td>
                <td className="px-5 py-3">
                  <span className="inline-flex whitespace-nowrap rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {qualityStageLabel(row)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
);

export const LeaderQualityBoardView: React.FC<LeaderQualityBoardViewProps> = ({
  board,
  onOpenFeature,
}) => {
  const total = board.stagingBugs + board.productionBugs;
  return (
    <section aria-labelledby="leader-quality-title" className="space-y-4">
      <div>
        <h2 id="leader-quality-title" className="text-sm font-bold text-stone-900 dark:text-white">
          Kualitas
        </h2>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Bug yang dilaporkan pada periode ini, dihitung per tim dan per Feature.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Bug di staging" value={`${board.stagingBugs}`} hint="ditemukan QA" />
        <StatCard
          label="Bug di production"
          value={`${board.productionBugs}`}
          hint="lolos ke user"
          tone={board.productionBugs > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label="Defect escape"
          value={percent(board.defectEscape.percent)}
          hint={`${board.defectEscape.count} dari ${total} bug`}
        />
        <StatCard
          label="Reopen"
          value={percent(board.reopen.percent)}
          hint={`${board.reopen.count} dari ${board.reopen.of} bug yang diperbaiki dibuka ulang`}
          tone={board.reopen.count > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Lulus sekali uji"
          value={percent(board.firstPass.percent)}
          hint={firstPassHint(board.firstPass)}
          tone={board.firstPass.percent === null ? 'default' : 'success'}
        />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <BugsPerWeek weeks={board.bugsByWeek} />
        <PerFeatureTable rows={board.features} onOpenFeature={onOpenFeature} />
      </div>
    </section>
  );
};
