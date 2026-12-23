import type { MyCrossWorkspaceLink, MyWorkItem, MyWorkReport, RelatedTask } from '@qlick/contracts';
import {
  PUNCTUALITY_SHORT_LABEL,
  type CrossWorkspaceLink,
  type DailyLoad,
  type DailyLoadDay,
  type MyWorkReportData,
  type WorkEffort,
  type WorkItemRow,
  type WorkRef,
} from '../../components/ui/organisms/myWorkReport';
import { mapRoleSection, roleSummary } from './mapRoleSection';
import { asDate, formatDayMonth, formatDayRange, weekdayLabel } from './reportFormat';

/** MY-WORK-REPORT / ROLE-REPORTS: maps the API contract to the "Laporan Saya" view-model. */

const ratioText = (ratio: number | null) =>
  ratio === null ? '' : ` (${ratio.toLocaleString('id-ID', { maximumFractionDigits: 1 })}×)`;

/** MY-WORK-REPORT P3: label of a task's planned time against the Workspace median. */
export function timeFairnessView(fairness: MyWorkItem['timeFairness']): {
  label: string;
  level: WorkItemRow['timeFairness'];
} {
  switch (fairness.level) {
    case 'tight':
      return { label: `Terlalu ketat${ratioText(fairness.ratio)}`, level: 'tight' };
    case 'loose':
      return { label: `Longgar${ratioText(fairness.ratio)}`, level: 'loose' };
    case 'fair':
      return { label: 'Wajar', level: 'fair' };
    case 'insufficient_data':
      return { label: 'Data belum cukup', level: 'unknown' };
    default:
      return { label: 'Tanpa effort/jadwal', level: 'unknown' };
  }
}

const effortOf = (effort: MyWorkItem['effort']): WorkEffort | null =>
  effort ? (effort.toUpperCase() as WorkEffort) : null;

function scheduleLabel(item: MyWorkItem): string | null {
  if (!item.dueDate) return null;
  return formatDayRange(item.startDate ?? item.dueDate, item.dueDate);
}

/** "Telat 1 hari", "Menunggu QA, dikirim 18 Des", "Tepat waktu, dikirim 21 Des". */
export function punctualityLabel(item: MyWorkItem): string {
  const sent = item.submittedDate ? `dikirim ${formatDayMonth(item.submittedDate)}` : null;
  const withSent = (label: string) => (sent ? `${label}, ${sent}` : label);
  switch (item.punctuality) {
    case 'late':
      return `Telat ${item.daysLate} hari`;
    case 'finished_late':
      return `Selesai telat ${item.daysLate} hari`;
    case 'waiting_on_others':
      return item.waitingOn?.role === 'developer' ? 'Menunggu Developer' : withSent('Menunggu QA');
    case 'on_time':
      return withSent('Tepat waktu');
    default:
      return PUNCTUALITY_SHORT_LABEL[item.punctuality];
  }
}

/** Redacted tasks show neither title nor Workspace (ADR-047, AUTH-011). */
function refOf(task: RelatedTask): WorkRef {
  return task.isRedacted
    ? { title: 'Kerjaan yang tidak bisa kamu buka', workspaceName: 'workspace lain' }
    : { title: task.title, workspaceName: task.workspaceName };
}

/** MY-WORK-REPORT P4: overlaps across Workspaces. */
function mapCrossWorkspace(report: MyWorkReport): CrossWorkspaceLink[] {
  const itemById = new Map(report.items.map((item) => [item.taskId, item]));
  return report.crossWorkspace.map((link: MyCrossWorkspaceLink): CrossWorkspaceLink => {
    if (link.kind === 'schedule_conflict') {
      return {
        kind: 'schedule_conflict',
        id: link.id,
        dateLabel: formatDayRange(link.from, link.to),
        peakPercent: link.peakPercent,
        items: link.taskIds.map((taskId) => {
          const item = itemById.get(taskId);
          return item
            ? {
                title: item.title,
                workspaceName: item.workspaceName,
                effort: effortOf(item.effort),
              }
            : { title: 'Kerjaan di luar daftar periode ini', workspaceName: '—', effort: null };
        }),
      };
    }
    if (link.kind === 'dependency') {
      const blockedStart = link.blocked.startDate;
      const blockerDue = link.blocker.dueDate;
      return {
        kind: 'dependency',
        id: link.id,
        blocker: refOf(link.blocker),
        blocked: refOf(link.blocked),
        note:
          link.startsBeforeDependencyDone && blockedStart && blockerDue
            ? `Dijadwalkan mulai ${formatDayMonth(blockedStart)}, sebelum dependency selesai (${formatDayMonth(blockerDue)}).`
            : 'Urutan jadwal aman.',
      };
    }
    return {
      kind: 'related',
      id: link.id,
      from: refOf(link.from),
      to: refOf(link.to),
      note: link.type === 'duplicates' ? 'Ditandai sebagai duplikat.' : 'Ditandai saling terkait.',
    };
  });
}

function mapDailyLoad(load: MyWorkReport['load']): DailyLoad {
  const holidays = new Set(load.holidayDates);
  const dayOf = (date: string, over: Partial<DailyLoadDay>): DailyLoadDay => ({
    date,
    weekdayLabel: weekdayLabel(date),
    dayOfMonthLabel: String(asDate(date).getUTCDate()),
    segments: [],
    ...over,
  });
  const days = [
    ...load.days.map((day) =>
      dayOf(day.date, {
        segments: day.segments,
        offLabel: holidays.has(day.date) && day.totalPercent === 0 ? 'Libur' : undefined,
      }),
    ),
    ...load.timeOffDates.map((date) => dayOf(date, { offLabel: 'Cuti' })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const overDays = load.days.filter((day) => day.totalPercent > 100);
  const peak = Math.max(0, ...load.days.map((day) => day.totalPercent));
  const [first] = overDays;
  const unmeasured = load.unmeasuredTaskIds.length;
  const waiting = load.waitingForDeveloperTaskIds.length;
  const returned = load.returnedTaskIds.length;
  return {
    capacityPointsPerWeek: load.weeklyCapacityPoints,
    isOverloaded: overDays.length > 0,
    summary: first
      ? {
          tone: 'late',
          label:
            overDays.length === 1
              ? `${weekdayLabel(first.date)} ${formatDayMonth(first.date)} ${first.totalPercent}%`
              : `${overDays.length} hari di atas 100%, puncak ${peak}%`,
        }
      : { tone: 'neutral', label: peak > 0 ? `Puncak ${peak}%` : 'Belum ada beban terjadwal' },
    days,
    unmeasuredNote: unmeasured
      ? `${unmeasured} Subtask berjadwal belum punya effort, jadi bebannya belum diukur dan tidak dihitung di grafik.`
      : undefined,
    waitingNote: waiting
      ? `${waiting} Subtask QA menunggu Developer, jadi belum dihitung minggu ini.`
      : undefined,
    returnedNote: returned
      ? `${returned} Subtask dikembalikan QA ada di "Giliran kamu" dan tidak dihitung sebagai beban.`
      : undefined,
  };
}

function mapItem(item: MyWorkItem): WorkItemRow {
  const fairness = timeFairnessView(item.timeFairness);
  return {
    id: item.taskId,
    title: item.title,
    featureName: item.featureName ?? 'Feature',
    workspaceId: item.workspaceId,
    workspaceName: item.workspaceName,
    effort: effortOf(item.effort),
    scheduleLabel: scheduleLabel(item),
    role: item.role,
    punctuality: item.punctuality,
    punctualityLabel: punctualityLabel(item),
    timeFairnessLabel: fairness.label,
    timeFairness: fairness.level,
  };
}

/** The reader's date when the report was made, only used for "hari ini", "besok", "kemarin". */
function localDate(iso: string): string {
  const at = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

export function mapMyWorkReport(report: MyWorkReport): MyWorkReportData {
  const today = localDate(report.generatedAt);
  return {
    roleSummary: roleSummary(report.roleSections),
    workspaces: report.workspaces,
    sections: report.roleSections.map((section) => mapRoleSection(section, today)),
    dailyLoad: mapDailyLoad(report.load),
    crossWorkspace: mapCrossWorkspace(report),
    items: report.items.map(mapItem),
  };
}
