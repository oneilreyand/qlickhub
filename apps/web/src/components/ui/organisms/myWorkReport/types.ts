import type { ReportCardKey, ReportRole, WorkPunctuality } from '@qlick/contracts';

/**
 * View-model types for "Laporan Saya" (MY-WORK-REPORT, ROLE-REPORTS). The API contract in
 * `@qlick/contracts` is the source of truth; `features/myWork` maps it into these shapes. Every
 * number and list is computed by the backend.
 */
export type { ReportRole, WorkPunctuality };

/** Meaning of a coloured label. The text always says the same thing; colour only supports it. */
export type ReportTone = 'late' | 'risk' | 'waiting' | 'good' | 'neutral' | 'missing';

export interface ReportPill {
  label: string;
  tone: ReportTone;
}

/** Where a row leads. The page of a task or Bug reads the active Workspace, so it is switched. */
export interface ReportTarget {
  path: string;
  workspaceId: string;
}

/** Part of the page a summary card points to. */
export type ReportBlock = 'actions' | 'side' | 'progress' | 'items';

export interface ReportSummaryCard {
  key: ReportCardKey;
  pill: ReportPill;
  value: number;
  /** Denominator, e.g. "5 dari 6". */
  total: number | null;
  hint: string;
  block: ReportBlock;
  /** Filter set on the full list when the card points to it. */
  punctuality?: WorkPunctuality;
}

export interface ReportEntryView {
  id: string;
  title: string;
  /** e.g. "Refund otomatis · Payment". */
  context: string;
  pill: ReportPill;
  text: string | null;
  /** Text a person wrote, e.g. the QA review notes. */
  quote: { label: string; text: string } | null;
  /** Result the reader should know, e.g. "Dikirim 18 Des, sebelum tenggat 20 Des". */
  outcome: { text: string; tone: 'good' | 'late' | 'neutral' } | null;
  /** Present when it is the reader's turn. */
  actionLabel: string | null;
  target: ReportTarget;
}

export interface CountOf {
  done: number;
  total: number;
}

export interface TestProgressRow {
  id: string;
  title: string;
  workspaceName: string;
  developerReady: CountOf;
  testCases: CountOf;
  failed: number;
  untestedCriteria: number;
  hold: ReportPill;
  target: ReportTarget;
}

export interface FeatureProgressRow {
  id: string;
  title: string;
  workspaceName: string;
  dueLabel: string | null;
  duePill: ReportPill | null;
  developer: CountOf;
  qa: CountOf;
  holderLabel: string;
  attention: string;
  target: ReportTarget;
}

export interface CompletedGroupView {
  key: string;
  count: number;
  /** e.g. "Subtask" or "hasil uji"; shown after the number. */
  noun: string;
  items: { id: string; title: string; meta: string; target: ReportTarget }[];
}

export interface RoleSectionViewData {
  role: ReportRole;
  tabLabel: string;
  cards: ReportSummaryCard[];
  actions: ReportEntryView[];
  actionsNote: string | null;
  /** "Menunggu orang lain", or "Siap masuk rilis" for a Planner. */
  side: {
    title: string;
    emptyText: string;
    entries: ReportEntryView[];
    links: { label: string; target: ReportTarget }[];
  };
  testProgress: TestProgressRow[] | null;
  featureProgress: FeatureProgressRow[] | null;
  completed: CompletedGroupView[];
}

export type WorkEffort = 'XS' | 'S' | 'M' | 'L' | 'XL';

export interface ReportWorkspace {
  id: string;
  name: string;
}

export interface DailyLoadSegment {
  workspaceId: string;
  /** Share of the member's daily capacity used by this workspace, in percent. */
  percent: number;
}

export interface DailyLoadDay {
  /** ISO date `YYYY-MM-DD`. */
  date: string;
  weekdayLabel: string;
  dayOfMonthLabel: string;
  segments: DailyLoadSegment[];
  /** "Libur" or "Cuti": a day without capacity, shown instead of 0%. */
  offLabel?: string;
}

export interface DailyLoad {
  capacityPointsPerWeek: number;
  /** Shown while the section is folded, e.g. "Rab 23 Des 120%". */
  summary: ReportPill;
  isOverloaded: boolean;
  days: DailyLoadDay[];
  /** Scheduled work without effort ("beban belum diukur", AC-2.2); omitted when none. */
  unmeasuredNote?: string;
  /** QA work left out of this week because Developers have not handed over; omitted when none. */
  waitingNote?: string;
  /** Subtasks QA returned: fixes, not planned work (ROLE-WORKLOAD). */
  returnedNote?: string;
}

export interface WorkRef {
  title: string;
  workspaceName: string;
}

export type CrossWorkspaceLink =
  | {
      kind: 'schedule_conflict';
      id: string;
      dateLabel: string;
      peakPercent: number;
      items: (WorkRef & { effort: WorkEffort | null })[];
    }
  | { kind: 'dependency'; id: string; blocker: WorkRef; blocked: WorkRef; note: string }
  | { kind: 'related'; id: string; from: WorkRef; to: WorkRef; note: string };

export interface WorkItemRow {
  id: string;
  title: string;
  featureName: string;
  workspaceId: string;
  workspaceName: string;
  effort: WorkEffort | null;
  /** e.g. "27 – 28 Okt"; null when not scheduled. */
  scheduleLabel: string | null;
  role: ReportRole;
  punctuality: WorkPunctuality;
  /** e.g. "Telat 1 hari", "Menunggu QA, dikirim 18 Des". */
  punctualityLabel: string;
  /** e.g. "Terlalu ketat (0,4×)", "Wajar", "Data belum cukup". */
  timeFairnessLabel: string;
  timeFairness: 'tight' | 'fair' | 'loose' | 'unknown';
}

export interface MyWorkReportData {
  /** e.g. "Developer di Payment dan Mobile App". */
  roleSummary: string;
  workspaces: ReportWorkspace[];
  sections: RoleSectionViewData[];
  dailyLoad: DailyLoad;
  crossWorkspace: CrossWorkspaceLink[];
  items: WorkItemRow[];
}
