import React from 'react';
import {
  AlertTriangle,
  Bug,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Hand,
  Hourglass,
  ListChecks,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { WorkQueueBucketCode, WorkQueueItem } from '@qlick/contracts';
import { matchesDueFilter } from '../../../../lib/utils/workQueueFilters';
import { getQueueItemActionLabel } from '../../../../lib/utils/workQueueRoute';

export const bucketIcons: Record<WorkQueueBucketCode, React.ReactNode> = {
  po_requirement_work: <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />,
  po_release_decision: <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />,
  po_timeline_work: <Calendar className="h-3.5 w-3.5" aria-hidden="true" />,
  dev_assigned_work: <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />,
  dev_blocked_work: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />,
  dev_bug_fix: <Wrench className="h-3.5 w-3.5" aria-hidden="true" />,
  qa_test_work: <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />,
  qa_retest_work: <Bug className="h-3.5 w-3.5" aria-hidden="true" />,
  qa_sign_off: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
  waiting_on_others: <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />,
  available_to_claim: <Hand className="h-3.5 w-3.5" aria-hidden="true" />,
};

export const bucketLabels: Record<WorkQueueBucketCode, string> = {
  po_requirement_work: 'Pekerjaan Requirement',
  po_release_decision: 'Keputusan Rilis',
  po_timeline_work: 'Pekerjaan Timeline',
  dev_assigned_work: 'Pekerjaan yang Ditugaskan',
  dev_blocked_work: 'Perlu Perbaikan',
  dev_bug_fix: 'Perbaikan Bug',
  qa_test_work: 'Pengujian dan Review',
  qa_retest_work: 'Pekerjaan Retest',
  qa_sign_off: 'Persetujuan QA',
  waiting_on_others: 'Menunggu Orang Lain',
  available_to_claim: 'Tersedia untuk Diambil',
};

export const bucketBadgeVariants: Record<
  WorkQueueBucketCode,
  'blocked' | 'review' | 'info' | 'passed' | 'neutral'
> = {
  po_requirement_work: 'info',
  po_release_decision: 'passed',
  po_timeline_work: 'info',
  dev_assigned_work: 'info',
  dev_blocked_work: 'review',
  dev_bug_fix: 'blocked',
  qa_test_work: 'info',
  qa_retest_work: 'blocked',
  qa_sign_off: 'passed',
  waiting_on_others: 'neutral',
  available_to_claim: 'passed',
};

export const priorityVariants = {
  urgent: 'blocked',
  high: 'review',
  medium: 'info',
  low: 'draft',
} as const;

export const priorityFlagClasses: Record<string, string> = {
  urgent: 'text-rose-600 dark:text-rose-400',
  high: 'text-amber-600 dark:text-amber-400',
  medium: 'text-sky-600 dark:text-sky-400',
  low: 'text-stone-500 dark:text-stone-400',
};

export const statusDotClasses: Record<string, string> = {
  todo: 'bg-stone-400 dark:bg-stone-500',
  open: 'bg-rose-500 dark:bg-rose-400',
  in_progress: 'bg-sky-500 dark:bg-sky-400',
  in_review: 'bg-amber-500 dark:bg-amber-400',
  changes_requested: 'bg-amber-500 dark:bg-amber-400',
  blocked: 'bg-rose-500 dark:bg-rose-400',
  ready_for_retest: 'bg-emerald-500 dark:bg-emerald-400',
  done: 'bg-emerald-500 dark:bg-emerald-400',
  closed: 'bg-stone-400 dark:bg-stone-500',
};

export const actionLabels: Record<string, string> = {
  add_requirement: 'Tambahkan Requirement',
  complete_requirement: 'Lengkapi Requirement',
  approve_product_brief: 'Setujui Brief',
  record_release_decision: 'Catat Keputusan Rilis',
  schedule_feature: 'Atur Jadwal Feature',
  review_timeline: 'Tinjau Timeline',
  start_subtask: 'Mulai Subtask',
  continue_subtask: 'Lanjutkan Subtask',
  address_review_feedback: 'Tindak Lanjuti Masukan Review',
  continue_bug_fix: 'Lanjutkan Perbaikan Bug',
  start_bug_fix: 'Mulai Perbaikan Bug',
  review_subtask: 'Tinjau Subtask',
  resume_qa_task: 'Lanjutkan Task QA',
  execute_qa_task: 'Kerjakan Task QA',
  verify_bug_fix: 'Verifikasi Perbaikan Bug',
  record_qa_sign_off: 'Catat Persetujuan QA',
  view_context: 'Lihat konteks',
  claim_subtask: 'Ambil Subtask',
};

export const workStateCopy = {
  actionable: { label: 'Siap ditindak', variant: 'passed' as const, action: 'Buka pekerjaan' },
  blocked: { label: 'Ada prasyarat', variant: 'review' as const, action: 'Lihat prasyarat' },
  read_only: { label: 'Informasi', variant: 'neutral' as const, action: 'Lihat konteks' },
};

/** Kata kerja tombol utama: tindakan berikutnya bila kartu bisa langsung dikerjakan (F6). */
export function primaryActionLabel(item: WorkQueueItem): string {
  const fallback = workStateCopy[item.workState].action;
  const special = getQueueItemActionLabel(item, '');
  if (special) return special;
  if (item.workState !== 'actionable') return fallback;
  return actionLabels[item.nextAction.code] || fallback;
}

export type DueHealth = 'overdue' | 'today' | 'upcoming' | 'none';

export function getDueHealth(dueDate: string | null): DueHealth {
  if (!dueDate) return 'none';
  if (matchesDueFilter(dueDate, 'overdue')) return 'overdue';
  if (matchesDueFilter(dueDate, 'today')) return 'today';
  return 'upcoming';
}
