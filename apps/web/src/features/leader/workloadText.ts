import {
  BUG_SEVERITY_KPI_LABELS,
  type LeaderCheckQueue,
  type LeaderFixQueue,
  type LeaderLoadRole,
  type LeaderQueueItem,
  type LeaderWorkload,
  type LeaderWorkloadMember,
} from '@qlick/contracts';

/** ROLE-WORKLOAD WL-2: the sentences of the "Beban kerja" tab, apart from the components. */

const formatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const asDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
export const shortDate = (isoDate: string) => formatter.format(asDate(isoDate));

/** "22–24 Des", or "30 Des – 2 Jan" when the month changes. */
export function dateRange(from: string, to: string): string {
  if (from === to) return shortDate(from);
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${asDate(from).getUTCDate()}–${shortDate(to)}`
    : `${shortDate(from)} – ${shortDate(to)}`;
}

/** e.g. "Minggu ini tersisa 3 hari kerja (22–24 Des). 25 Des libur." */
export function weekLeftText({
  isUpcoming,
  workingDaysLeft: days,
  holidays,
}: LeaderWorkload['thisWeek']): string {
  const closed = holidays.length ? ` ${holidays.map(shortDate).join(', ')} libur.` : '';
  if (!days.length) return `Tidak ada hari kerja tersisa minggu ini.${closed}`;
  const range = dateRange(days[0], days[days.length - 1]);
  return `${isUpcoming ? 'Minggu kerja berikutnya' : 'Minggu ini tersisa'} ${days.length} hari kerja (${range}).${closed}`;
}

export const LOAD_ROLE_TITLE: Record<LeaderLoadRole, string> = {
  developer: 'Developer',
  qa: 'QA',
  other: 'PO, Owner, dan Admin yang memegang Subtask',
};

const ROOM_FOR: Record<LeaderLoadRole, string> = {
  developer: 'bug dan perbaikan',
  qa: 'review dan retest',
  other: 'pekerjaan lain',
};

/** e.g. "4 orang, beban tim 78%. Batas aman 80%, sisanya untuk bug dan perbaikan." */
export function groupText(group: LeaderWorkload['groups'][number], shown: number): string {
  const people =
    shown === group.memberCount
      ? `${group.memberCount} orang`
      : `${shown} dari ${group.memberCount} orang`;
  return `${people}, beban tim ${group.percent}%. Batas aman ${group.safeLimit}%, sisanya untuk ${ROOM_FOR[group.role]}.`;
}

/** "Bayu dan Rani", "Bayu, Rani, dan 3 lainnya". */
export function namesText(names: string[]): string {
  if (names.length === 0) return 'Tidak ada';
  if (names.length <= 2) return names.join(' dan ');
  return names.length === 3
    ? `${names[0]}, ${names[1]}, dan ${names[2]}`
    : `${names[0]}, ${names[1]}, dan ${names.length - 2} lainnya`;
}

const age = (days: number | null): string | null =>
  days === null ? null : days === 0 ? 'hari ini' : `${days} hari kerja`;

const join = (...parts: (string | null | false | undefined)[]) => parts.filter(Boolean).join(', ');

/** What is inside "Perbaikan"; one item is described, more are counted. */
export function fixText({ bugs, returned, worst, oldestWorkingDays }: LeaderFixQueue): string {
  if (bugs + returned === 0) return 'kosong';
  if (bugs + returned === 1) {
    return join(
      bugs ? `bug ${BUG_SEVERITY_KPI_LABELS[worst!.severity]}` : 'dikembalikan QA',
      age(oldestWorkingDays),
    );
  }
  const urgent =
    worst && (worst.severity === 'critical' || worst.severity === 'high')
      ? BUG_SEVERITY_KPI_LABELS[worst.severity]
      : null;
  const which = !urgent
    ? ''
    : worst!.count === bugs
      ? ` ${urgent}`
      : ` (${worst!.count} ${urgent})`;
  return join(bugs > 0 && `${bugs} bug${which}`, returned > 0 && `${returned} dikembalikan QA`);
}

/** How long the oldest review or retest waits, and how many another QA can take too. */
export function checkText({ reviews, retests, shared, oldestWorkingDays }: LeaderCheckQueue) {
  if (reviews + retests === 0) return 'kosong';
  return join(
    oldestWorkingDays === null
      ? null
      : oldestWorkingDays === 0
        ? 'masuk hari ini'
        : `tertua ${oldestWorkingDays} hari kerja`,
    shared > 0 && `${shared} dibagi dengan QA lain`,
  );
}

/** One Workspace is only named; several show how the percent is divided (AUTH-011). */
export function workspaceText(rows: LeaderWorkloadMember['workspaces']): string | null {
  if (rows.length === 0) return null;
  const nameOf = (name: string | null) => name ?? 'Workspace lain';
  return rows.length === 1
    ? nameOf(rows[0].workspaceName)
    : rows.map((row) => `${nameOf(row.workspaceName)} ${row.percent}%`).join(', ');
}

/** Work of the other role, for someone who is Developer in one Workspace and QA in another. */
export function otherQueueText(member: LeaderWorkloadMember): string | null {
  const count =
    member.role === 'qa'
      ? member.fixes.bugs + member.fixes.returned
      : member.checks.reviews + member.checks.retests;
  if (!count) return null;
  return member.role === 'qa'
    ? `ditambah ${count} perbaikan sebagai Developer`
    : `ditambah ${count} review dan retest sebagai QA`;
}

/** Unfinished work of this week that the percent leaves out (ADR-056 butir 3). */
export function leftOutText(member: LeaderWorkloadMember): string | null {
  const [week] = member.weeks;
  if (!week) return null;
  return (
    join(
      week.unmeasuredCount > 0 && `${week.unmeasuredCount} belum diukur`,
      // QA has a column of its own for this.
      member.role !== 'qa' &&
        week.waitingForDeveloperCount > 0 &&
        `${week.waitingForDeveloperCount} menunggu Developer`,
    ) || null
  );
}

export function queueItemText(item: LeaderQueueItem): string {
  return join(
    item.kind === 'bug' && `Bug ${BUG_SEVERITY_KPI_LABELS[item.severity!]}`,
    item.kind === 'returned' && 'Dikembalikan QA',
    item.kind === 'review' && 'Menunggu review',
    item.kind === 'retest' && `Retest bug ${BUG_SEVERITY_KPI_LABELS[item.severity!]}`,
    item.waitingWorkingDays === null
      ? 'tanggal masuk tidak tercatat'
      : item.waitingWorkingDays === 0
        ? 'masuk hari ini'
        : `${item.waitingWorkingDays} hari kerja`,
    item.sharedBy > 1 && `dibagi ${item.sharedBy} QA`,
  );
}
