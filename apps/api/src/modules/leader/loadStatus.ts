import {
  BUG_SEVERITY_KPI_LABELS,
  LEADER_LOAD_SAFE_LIMIT,
  LEADER_QUEUE_LIMIT_WORKING_DAYS,
  type BugSeverity,
  type LeaderLoadRole,
  type LeaderLoadStatus,
  type LeaderQueueItem,
} from '@qlick/contracts';

/**
 * ROLE-WORKLOAD WL-2 (ADR-056 butir 6, W3, W5): Aman, Penuh, or Perlu dibantu, always with the
 * reason. Someone needs help above 100%, or when work that others wait for has been lying there for
 * more than two working days: a Critical/Major Bug, a returned Subtask, a review, or a retest.
 */

export type StatusQueueItem = Pick<LeaderQueueItem, 'kind' | 'severity' | 'waitingWorkingDays'>;

export interface LoadStatusInput {
  role: LeaderLoadRole;
  percent: number;
  /** Every working day left in the week is time off. */
  onLeave: boolean;
  queue: readonly StatusQueueItem[];
}

const SEVERITY_ORDER: BugSeverity[] = ['critical', 'high', 'medium', 'low'];
const URGENT = new Set<BugSeverity | null>(['critical', 'high']);

const inWords = (parts: string[]): string => {
  const text =
    parts.length <= 2
      ? parts.join(' dan ')
      : `${parts.slice(0, -1).join(', ')}, dan ${parts[parts.length - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export function loadStatus({ role, percent, onLeave, queue }: LoadStatusInput): LeaderLoadStatus {
  const overdue = queue
    .filter((item) => (item.waitingWorkingDays ?? 0) > LEADER_QUEUE_LIMIT_WORKING_DAYS)
    .sort((a, b) => b.waitingWorkingDays! - a.waitingWorkingDays!);
  const oldest = (kind: StatusQueueItem['kind']) => overdue.find((item) => item.kind === kind);
  const [bug] = overdue
    .filter((item) => item.kind === 'bug' && URGENT.has(item.severity))
    // Stable: the longest wait stays first within a severity.
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity!) - SEVERITY_ORDER.indexOf(b.severity!));
  const waits = (item: StatusQueueItem) => `menunggu ${item.waitingWorkingDays} hari kerja`;

  const help: [LeaderLoadStatus['reasons'][number], string][] = [];
  if (percent > 100) help.push(['over_capacity', `beban ${percent}%`]);
  if (bug) {
    help.push(['bug_waiting', `bug ${BUG_SEVERITY_KPI_LABELS[bug.severity!]} ${waits(bug)}`]);
  }
  const returned = oldest('returned');
  if (returned) help.push(['returned_waiting', `Subtask dikembalikan QA ${waits(returned)}`]);
  const review = oldest('review');
  if (review) help.push(['review_waiting', `review tertua ${waits(review)}`]);
  const retest = oldest('retest');
  if (retest) help.push(['retest_waiting', `retest tertua ${waits(retest)}`]);
  if (help.length) {
    return {
      level: 'needs_help',
      message: inWords(help.map(([, text]) => text)),
      reasons: help.map(([code]) => code),
    };
  }

  if (onLeave) {
    return {
      level: 'on_leave',
      message: 'Cuti di semua hari kerja yang tersisa',
      reasons: ['on_leave'],
    };
  }
  const limit = LEADER_LOAD_SAFE_LIMIT[role];
  return percent > limit
    ? {
        level: 'full',
        message: `Di atas batas aman ${limit}%`,
        reasons: ['above_safe_limit'],
      }
    : { level: 'safe', message: 'Dalam batas aman', reasons: ['within_safe_limit'] };
}
