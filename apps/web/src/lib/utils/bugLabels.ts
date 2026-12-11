import type {
  BugEnvironment,
  BugSeverity,
  BugSource,
  BugStatus,
  TicketChannel,
  TicketStatus,
} from '@qlick/contracts';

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

/** Short age label for a Bug list ("5 m", "3 j", "2 h"). */
export function formatBugAge(createdAt: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(createdAt).getTime()) / 60000));
  if (minutes < 60) return `${minutes} m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} j`;
  return `${Math.floor(hours / 24)} h`;
}

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: 'Baru',
  in_review: 'Ditinjau',
  waiting_on_user: 'Menunggu user',
  in_progress: 'Dikerjakan',
  resolved: 'Selesai',
  closed: 'Ditutup',
};

export const TICKET_CHANNEL_LABELS: Record<TicketChannel, string> = {
  whatsapp: 'WhatsApp',
  email: 'Email',
  phone: 'Telepon',
  in_app: 'Aplikasi',
  other: 'Lainnya',
};
