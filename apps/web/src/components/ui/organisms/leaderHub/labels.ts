import { LEADER_PIPELINE_STAGE_LABELS, type LeaderQualityFeatureRow } from '@qlick/contracts';
import type {
  LeaderBlockerCategory,
  LeaderFeatureHealth,
  LeaderSummaryStats,
  SdlcStageState,
} from './types';

export const HEALTH_LABEL: Record<LeaderFeatureHealth, string> = {
  blocked: 'Terhambat',
  at_risk: 'Berisiko',
  on_track: 'Aman',
};

export const HEALTH_BADGE: Record<LeaderFeatureHealth, 'blocked' | 'review' | 'passed'> = {
  blocked: 'blocked',
  at_risk: 'review',
  on_track: 'passed',
};

export function stageAriaLabel(stageLabel: string, stage: SdlcStageState): string {
  switch (stage.state) {
    case 'done':
      return `${stageLabel}: selesai`;
    case 'active':
      return `${stageLabel}: sedang berjalan, ${stage.days} hari`;
    case 'held':
      return `${stageLabel}: tertahan, ${stage.days} hari`;
    case 'untracked':
      return `${stageLabel}: belum dilacak`;
    default:
      return `${stageLabel}: belum`;
  }
}

export const BLOCKER_CATEGORY_LABEL: Record<LeaderBlockerCategory, string> = {
  external: 'Pihak eksternal',
  clarification: 'Menunggu klarifikasi',
  environment: 'Lingkungan/infra',
  dependency: 'Menunggu dependency',
  review: 'Menunggu review',
  access: 'Menunggu akses',
  other: 'Lainnya',
};

export type LeaderStatTone = 'neutral' | 'good' | 'warn' | 'bad';

export const LEADER_STAT_TONE_CLASS: Record<LeaderStatTone, string> = {
  neutral: 'text-stone-900 dark:text-white',
  good: 'text-emerald-700 dark:text-emerald-400',
  warn: 'text-amber-700 dark:text-amber-400',
  bad: 'text-rose-700 dark:text-rose-400',
};

export interface LeaderStatTile {
  label: string;
  value: number;
  caption: string;
  tone: LeaderStatTone;
}

export function buildLeaderStatTiles(
  stats: LeaderSummaryStats,
  weekLabel = 'minggu ini',
): LeaderStatTile[] {
  return [
    {
      label: 'Feature aktif',
      value: stats.activeFeatures,
      caption: `di ${stats.workspaceCount} workspace`,
      tone: 'neutral',
    },
    { label: 'Aman', value: stats.onTrack, caption: 'sesuai jadwal', tone: 'good' },
    { label: 'Berisiko', value: stats.atRisk, caption: 'perlu dipantau', tone: 'warn' },
    { label: 'Terhambat', value: stats.blocked, caption: 'ada hambatan/tertahan', tone: 'bad' },
    {
      label: 'Hambatan terbuka',
      value: stats.openBlockers,
      caption:
        stats.openBlockers > 0
          ? `rata-rata umur ${stats.openBlockerAverageAgeDays} hari`
          : 'tidak ada hambatan',
      tone: 'neutral',
    },
    {
      label: 'Melebihi kapasitas',
      value: stats.overCapacityMembers,
      caption: `anggota ${weekLabel}`,
      tone: stats.overCapacityMembers > 0 ? 'bad' : 'neutral',
    },
  ];
}

/* LEADER-PIPELINE-HUB P8 (AC-8.2): load levels named in text, not only by colour. */
export type WorkloadLevel = 'light' | 'balanced' | 'over';

export const WORKLOAD_LEVEL_LABEL: Record<WorkloadLevel, string> = {
  light: 'Ringan',
  balanced: 'Seimbang',
  over: 'Melebihi',
};

export const WORKLOAD_LEVEL_CLASS: Record<WorkloadLevel, string> = {
  light: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  balanced: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  over: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
};

/** AC-8.2: Ringan < 40%, Seimbang 40–100%, Melebihi > 100%. */
export function workloadLevel(percent: number): WorkloadLevel {
  if (percent > 100) return 'over';
  if (percent >= 40) return 'balanced';
  return 'light';
}

/* Blocker age chip and Ping PIC cooldown, shared by Ikhtisar and the Hambatan tab (P4, P9). */
export function blockerAgeChipClass(ageDays: number): string {
  if (ageDays >= 4) return 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
  if (ageDays >= 3) return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';
  return 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
}

const pingTimeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });

/** Returns the time label when the ping is still cooling down, otherwise null. */
export function pingCooldownLabel(nextPingAvailableAt: string | null | undefined, now: Date) {
  if (!nextPingAvailableAt) return null;
  const next = new Date(nextPingAvailableAt);
  return next.getTime() > now.getTime() ? pingTimeFormatter.format(next) : null;
}

const releasedDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Jakarta',
});

/** LEADER-PIPELINE-HUB P10: "Tahap" column of the per-Feature quality table. */
export function qualityStageLabel(row: LeaderQualityFeatureRow): string {
  if (row.status === 'released' && row.releasedAt) {
    return `Dirilis ${releasedDate.format(new Date(row.releasedAt))}`;
  }
  if (row.status === 'done') return 'Selesai';
  if (row.status === 'canceled') return 'Dibatalkan';
  return row.currentStage ? LEADER_PIPELINE_STAGE_LABELS[row.currentStage] : '—';
}

/** LEADER-PIPELINE-HUB P11: one report point per non-empty line; a leading "- " is dropped. */
export const sectionLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim().replace(/^-\s+/, ''))
    .filter(Boolean);
