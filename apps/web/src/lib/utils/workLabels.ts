import type {
  BugSeverity,
  BugStatus,
  DeliveryArea,
  TaskPriority,
  TaskStatus,
} from '@qlick/contracts';
import { BUG_SEVERITY_LABELS, BUG_STATUS_LABELS } from './bugLabels';

/**
 * One place for the Indonesian labels of work enums (UXP-4b READABLE-LABELS). Screens call
 * these helpers instead of printing enum values; an unknown value is humanized, never shown raw.
 */
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'Belum Dikerjakan',
  in_progress: 'Sedang Dikerjakan',
  in_review: 'Dalam Review',
  changes_requested: 'Perlu Perbaikan',
  done: 'Selesai',
  canceled: 'Dibatalkan',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  urgent: 'Mendesak',
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

export const DELIVERY_AREA_LABELS: Record<DeliveryArea, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  mobile: 'Mobile',
  fullstack: 'Fullstack',
  qa: 'QA',
};

/** "needs_triage" → "Needs triage": readable fallback for a value without a label yet. */
export function humanizeEnum(value: string): string {
  const text = value.replace(/[_-]+/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

const pick = (labels: Record<string, string>, value: string | null | undefined) =>
  value ? (labels[value] ?? humanizeEnum(value)) : '';

export const taskStatusLabel = (status: TaskStatus | string | null | undefined) =>
  pick(TASK_STATUS_LABELS, status);
export const priorityLabel = (priority: TaskPriority | string | null | undefined) =>
  pick(PRIORITY_LABELS, priority);
export const deliveryAreaLabel = (area: DeliveryArea | string | null | undefined) =>
  pick(DELIVERY_AREA_LABELS, area);
export const bugSeverityLabel = (severity: BugSeverity | string | null | undefined) =>
  pick(BUG_SEVERITY_LABELS, severity);
export const bugStatusLabel = (status: BugStatus | string | null | undefined) =>
  pick(BUG_STATUS_LABELS, status);

/** Status label for a work item whose subject may be a Bug or a Task/Feature. */
export const workStatusLabel = (subjectType: string, status: string) =>
  subjectType === 'bug' ? bugStatusLabel(status) : taskStatusLabel(status);
