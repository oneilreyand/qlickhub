import { BUG_SEVERITY_KPI_LABELS } from '@qlick/contracts';
import type {
  BugEnvironment,
  BugScope,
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

/** QA-KPI-DATA D1: KPI 2027 names (critical → Critical, high → Major, medium → Minor, low → Trivial). */
export const BUG_SEVERITY_LABELS: Record<BugSeverity, string> = BUG_SEVERITY_KPI_LABELS;

/** Severity choices in KPI order for every Bug form. */
export const BUG_SEVERITY_OPTIONS: Array<{ value: BugSeverity; label: string }> = (
  ['critical', 'high', 'medium', 'low'] as const
).map((value) => ({ value, label: BUG_SEVERITY_LABELS[value] }));

/** QA-012: release scope of a Bug; `null` (older Bugs, findings before triage) = not decided. */
export const BUG_SCOPE_LABELS: Record<BugScope, string> = {
  in_scope: 'In scope',
  out_of_scope: 'Out of scope',
};

export function bugScopeLabel(scope: BugScope | null | undefined): string {
  return scope ? BUG_SCOPE_LABELS[scope] : 'Belum ditentukan';
}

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

/** Bugs still needing work on a Feature: not verified and not rejected (FEATURE-BUG-SIGNALS). */
export function summarizeFeatureBugs(bugs: Array<{ status: BugStatus; severity: BugSeverity }>): {
  total: number;
  active: number;
  criticalHighActive: number;
} {
  const active = bugs.filter((bug) => bug.status !== 'verified' && bug.status !== 'rejected');
  return {
    total: bugs.length,
    active: active.length,
    criticalHighActive: active.filter(
      (bug) => bug.severity === 'critical' || bug.severity === 'high',
    ).length,
  };
}
