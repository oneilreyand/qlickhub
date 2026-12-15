/**
 * Indonesian wording for work-queue reasons (UX-POLISH-AUDIT UXP-4a). The queue reason is read by
 * people in Tugas Saya, so it uses labels, never enum values or gate codes; the structured fields
 * (status, nextAction.code, blockers) keep the machine values.
 */

const AREA_LABELS: Record<string, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  mobile: 'Mobile',
  fullstack: 'Fullstack',
  qa: 'QA',
};

const TASK_STATUS_LABELS: Record<string, string> = {
  todo: 'belum dikerjakan',
  in_progress: 'sedang dikerjakan',
  in_review: 'menunggu review QA',
  changes_requested: 'perlu perbaikan',
  done: 'selesai',
  canceled: 'dibatalkan',
  cancelled: 'dibatalkan',
};

const BUG_SEVERITY_LABELS: Record<string, string> = {
  critical: 'kritis',
  high: 'tinggi',
  medium: 'sedang',
  low: 'rendah',
};

const BUG_STATUS_LABELS: Record<string, string> = {
  needs_triage: 'menunggu triase',
  open: 'terbuka',
  in_progress: 'sedang diperbaiki',
  resolved: 'menunggu retest',
  verified: 'terverifikasi',
  reopened: 'dibuka kembali',
  rejected: 'ditolak',
};

const SIGN_OFF_LABELS: Record<string, string> = {
  approved: 'disetujui',
  rejected: 'ditolak',
};

const QA_GATE_LABELS: Record<string, string> = {
  qa_test_cycle_missing: 'siklus uji belum dimulai',
  scoped_run_in_progress: 'masih ada run uji yang belum selesai',
  scoped_result_missing: 'ada Test Case yang belum diuji',
  scoped_result_not_passed: 'ada hasil uji yang belum lulus',
  evidence_manifest_missing: 'ada hasil uji tanpa bukti',
  acceptance_criteria_uncovered: 'ada Kriteria Penerimaan yang belum diuji',
  unverified_bug: 'ada Bug yang belum terverifikasi',
};

const label = (map: Record<string, string>, value: string | null | undefined, fallback: string) =>
  (value && map[value]) || fallback;

export const areaLabel = (area: string | null | undefined) =>
  label(AREA_LABELS, area, 'pengembangan');
export const taskStatusLabel = (status: string) =>
  label(TASK_STATUS_LABELS, status, status.replaceAll('_', ' '));
export const bugSeverityLabel = (severity: string) =>
  label(BUG_SEVERITY_LABELS, severity, severity);
export const bugStatusLabel = (status: string) =>
  label(BUG_STATUS_LABELS, status, status.replaceAll('_', ' '));
export const signOffLabel = (decision: string) => label(SIGN_OFF_LABELS, decision, decision);

/** "siklus uji belum dimulai dan ada Bug yang belum terverifikasi" — never the raw gate codes. */
export function describeQaGates(codes: readonly string[]): string {
  const phrases = [
    ...new Set(codes.map((code) => QA_GATE_LABELS[code] ?? 'syarat bukti uji belum terpenuhi')),
  ];
  if (phrases.length <= 1) return phrases[0] ?? 'syarat bukti uji belum terpenuhi';
  return `${phrases.slice(0, -1).join(', ')} dan ${phrases[phrases.length - 1]}`;
}
