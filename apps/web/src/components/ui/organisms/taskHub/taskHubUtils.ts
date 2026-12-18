import type { DeliveryArea, FolderTreeNode, Task } from '@qlick/contracts';

export interface TaskHubMemberInfo {
  name: string;
  role?: string;
}

export const AREA_SHORT: Record<DeliveryArea, string> = {
  backend: 'BE',
  frontend: 'FE',
  mobile: 'MOB',
  fullstack: 'FS',
  qa: 'QA',
};

export const AREA_BADGE_CLASSES: Record<DeliveryArea, string> = {
  backend:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  frontend:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  qa: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  mobile:
    'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  fullstack:
    'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
};

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function buildFolderNameMap(nodes: FolderTreeNode[]): Map<string, string> {
  const map = new Map<string, string>();
  function traverse(items: FolderTreeNode[]) {
    for (const item of items) {
      map.set(item.id, item.name);
      if (item.children && item.children.length > 0) {
        traverse(item.children);
      }
    }
  }
  traverse(nodes);
  return map;
}

export function formatCompactDateRange(
  startDate?: string | null,
  dueDate?: string | null,
): string | null {
  const parse = (raw?: string | null) => {
    if (!raw || !/^\d{4}-\d{2}-\d{2}/.test(raw)) return null;
    const [y, m, d] = raw.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d || m < 1 || m > 12) return null;
    return { y, m, d, label: `${String(d).padStart(2, '0')} ${SHORT_MONTHS_ID[m - 1]}` };
  };

  const s = parse(startDate);
  const e = parse(dueDate);
  if (s && e) {
    if (s.y === e.y && s.m === e.m) {
      return `${String(s.d).padStart(2, '0')}–${String(e.d).padStart(2, '0')} ${SHORT_MONTHS_ID[e.m - 1]}`;
    }
    return `${s.label}–${e.label}`;
  }
  if (e) return e.label;
  if (s) return s.label;
  return null;
}

export function getTaskPicInfo(
  task: Task,
  membersByUserId?: Record<string, TaskHubMemberInfo>,
  preferAssigneeOnly = false,
): { name: string; label: string } | null {
  if (!membersByUserId) return null;
  if (task.assigneeId && membersByUserId[task.assigneeId]) {
    const name = membersByUserId[task.assigneeId].name;
    return { name, label: `PIC: ${name}` };
  }
  if (!preferAssigneeOnly && task.reporterId && membersByUserId[task.reporterId]) {
    const name = membersByUserId[task.reporterId].name;
    return { name, label: `Pelapor: ${name}` };
  }
  return null;
}

export function buildSubtaskAreaTooltip(summary?: Task['subtaskSummary']): string {
  if (!summary) return '';
  const parts: string[] = [];
  if (summary.areas.backend.total > 0) {
    parts.push(`BE ${summary.areas.backend.completed}/${summary.areas.backend.total}`);
  }
  if (summary.areas.frontend.total > 0) {
    parts.push(`FE ${summary.areas.frontend.completed}/${summary.areas.frontend.total}`);
  }
  if (summary.areas.mobile.total > 0) {
    parts.push(`MOB ${summary.areas.mobile.completed}/${summary.areas.mobile.total}`);
  }
  if (summary.areas.fullstack.total > 0) {
    parts.push(`FS ${summary.areas.fullstack.completed}/${summary.areas.fullstack.total}`);
  }
  if (summary.areas.qa.total > 0) {
    parts.push(`QA ${summary.areas.qa.completed}/${summary.areas.qa.total}`);
  }
  return parts.join(' · ');
}
