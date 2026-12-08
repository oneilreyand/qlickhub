import type { BugEnvironment, BugSeverity, BugSource, BugStatus } from '@qlick/contracts';

/** Display labels for Bug fields shared by Bug views (BUG-SOURCES). */
export const BUG_ENVIRONMENT_LABELS: Record<BugEnvironment, string> = {
  development: 'Development',
  staging: 'Staging',
  production: 'Production',
};

export const BUG_SOURCE_LABELS: Record<BugSource, string> = {
  dev_finding: 'Temuan Developer',
  qa_test: 'Uji QA',
  production: 'Production',
  user_ticket: 'Tiket user',
};

export const BUG_SEVERITY_LABELS: Record<BugSeverity, string> = {
  critical: 'Kritis',
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

export const BUG_STATUS_LABELS: Record<BugStatus, string> = {
  needs_triage: 'Perlu Triase',
  open: 'Terbuka',
  in_progress: 'Sedang Dikerjakan',
  resolved: 'Selesai Diperbaiki · Perlu Retest',
  verified: 'Terverifikasi',
  reopened: 'Dibuka Kembali',
  rejected: 'Ditolak',
};
