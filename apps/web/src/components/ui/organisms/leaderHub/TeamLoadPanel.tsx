import React from 'react';
import { Button } from '../../atoms/Button';
import { LoadMeter } from './LoadMeter';
import { LOAD_TONE_TEXT, loadTone } from './loadTone';
import type { LeaderNeedsHelpMember, LeaderTeamAreaLoad } from './types';

export interface TeamLoadPanelProps {
  areas: LeaderTeamAreaLoad[];
  needsHelp: LeaderNeedsHelpMember[];
  /** e.g. "minggu ini", "minggu lalu" (AC-2.2). */
  weekLabel?: string;
  /** ROLE-WORKLOAD: a week that is over shows its plan, not what was left of it. */
  isPastWeek?: boolean;
  onOpenMember?: (memberId: string) => void;
  onSeeAll?: () => void;
}

/** Load per specialty and who needs help, with the labels of the "Beban kerja" tab (gambar 4). */
export const TeamLoadPanel: React.FC<TeamLoadPanelProps> = ({
  areas,
  needsHelp,
  weekLabel = 'minggu ini',
  isPastWeek = false,
  onOpenMember,
  onSeeAll,
}) => (
  <section
    aria-labelledby="leader-team-load-title"
    className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
  >
    <h2 id="leader-team-load-title" className="text-lg font-bold text-stone-900 dark:text-white">
      Beban tim {weekLabel}
    </h2>
    <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
      {isPastWeek
        ? 'Rencana minggu itu: poin terjadwal dibagi kapasitas. Garis menandai batas aman.'
        : 'Poin yang belum selesai dibagi kapasitas yang tersisa. Garis menandai batas aman.'}
    </p>

    <div className="mt-4 grid gap-6 md:grid-cols-2 md:gap-10">
      {areas.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400">
          Belum ada Developer atau QA di workspace ini.
        </p>
      ) : (
        <ul className="space-y-4">
          {areas.map((area) => (
            <li key={area.key}>
              <div className="flex items-center justify-between text-sm font-semibold">
                <span className="text-stone-900 dark:text-white">{area.label}</span>
                <span
                  className={`tabular-nums ${LOAD_TONE_TEXT[loadTone(area.percent, area.safeLimit)]}`}
                >
                  {area.percent}%
                </span>
              </div>
              <LoadMeter
                label={`Beban ${area.label}`}
                percent={area.percent}
                safeLimit={area.safeLimit}
                className="mt-1.5"
              />
            </li>
          ))}
        </ul>
      )}

      <div>
        <h3 className="text-sm font-medium text-stone-500 dark:text-stone-400">Perlu dibantu</h3>
        {needsHelp.length === 0 ? (
          <p className="mt-2 border-t border-stone-100 pt-3 text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
            Tidak ada anggota yang perlu dibantu {weekLabel}.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
            {needsHelp.map((member) => (
              <li
                key={member.memberId}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <div className="min-w-0 break-words">
                  <p className="font-semibold text-stone-900 dark:text-white">
                    {member.name}, {member.areaLabel}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-300">{member.reason}</p>
                </div>
                {onOpenMember && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenMember(member.memberId)}
                    aria-label={`Lihat kerjaan ${member.name}`}
                  >
                    Lihat
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="mt-3 cursor-pointer text-sm font-semibold text-lime-800 underline underline-offset-2 hover:text-lime-900 dark:text-[#B1E743]"
          >
            Lihat semua beban kerja
          </button>
        )}
      </div>
    </div>
  </section>
);
