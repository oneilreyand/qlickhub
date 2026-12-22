import type {
  MyWorkItem,
  ReportAction,
  ReportRoleSection,
  ReportWaiting,
  WorkspaceRole,
} from '@qlick/contracts';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../../db/sequelize.js';
import { todayInTimeZone, type WorkingDayCalendar } from '../../workspaces/internal/workingDays.js';
import { workingDaysAfter } from '../workReportRules.js';

/** ROLE-REPORTS (ADR-055): shared inputs and helpers of the per-role report sections. */

export interface ReportWorkspaceContext {
  id: string;
  name: string;
  timezone: string;
  role: WorkspaceRole;
  calendar: WorkingDayCalendar;
  today: string;
}

/** A task the reader executes (Subtask) or plans (Feature), already classified. */
export interface ReportTask {
  item: MyWorkItem;
  deliveryArea: string | null;
  reviewNotes: string | null;
  /** The parent Feature is still active; true for a Feature itself. */
  featureActive: boolean;
  inPeriod: boolean;
}

export interface SectionContext {
  actorId: string;
  now: Date;
  period: { from: string; to: string };
  workspaces: Map<string, ReportWorkspaceContext>;
  /** Everything assigned to the reader plus, for Planners, the Features of the Workspace. */
  tasks: ReportTask[];
}

export type EntryFields = Omit<ReportAction, 'code'>;

export function emptySection(
  role: ReportRoleSection['role'],
  workspaces: ReportWorkspaceContext[],
): ReportRoleSection {
  return {
    role,
    workspaces: workspaces.map(({ id, name, role }) => ({ id, name, role })),
    cards: [],
    actions: [],
    waiting: [],
    completed: [],
    featureProgress: [],
    readyForRelease: [],
    testProgress: [],
    triageWaiting: null,
  };
}

export function select<T extends object>(
  sql: string,
  replacements: Record<string, unknown>,
): Promise<T[]> {
  return sequelize.query<T>(sql, { type: QueryTypes.SELECT, replacements });
}

const NOTE_LIMIT = 280;

export function excerpt(text: string | null | undefined): string | null {
  const value = text?.replace(/\s+/g, ' ').trim();
  if (!value) return null;
  return value.length <= NOTE_LIMIT ? value : `${value.slice(0, NOTE_LIMIT - 1).trimEnd()}…`;
}

export function localDate(workspace: ReportWorkspaceContext, at: Date | string): string {
  return todayInTimeZone(workspace.timezone, new Date(at));
}

/** Fills everything an entry shares, so each rule only states what is specific to it. */
export function entry(
  context: SectionContext,
  fields: Pick<EntryFields, 'id' | 'subjectType' | 'subjectId' | 'title' | 'workspaceId'> &
    Partial<EntryFields>,
): EntryFields {
  const workspace = context.workspaces.get(fields.workspaceId)!;
  const since = fields.since ?? null;
  return {
    featureId: null,
    featureName: null,
    dueDate: null,
    punctuality: null,
    daysLate: null,
    severity: null,
    personName: null,
    note: null,
    detail: null,
    readiness: null,
    ...fields,
    workspaceName: workspace.name,
    since,
    workingDaysSince: since ? workingDaysAfter(since, workspace.today, workspace.calendar) : null,
  };
}

export function taskEntry(
  context: SectionContext,
  task: ReportTask,
  over: Partial<EntryFields> = {},
): EntryFields {
  const { item } = task;
  return entry(context, {
    id: item.taskId,
    subjectType: item.kind,
    subjectId: item.taskId,
    title: item.title,
    workspaceId: item.workspaceId,
    featureId: item.featureId,
    featureName: item.featureName,
    dueDate: item.dueDate,
    punctuality: item.punctuality,
    daysLate: item.daysLate,
    ...over,
  });
}

const SEVERITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 } as const;

/** Most urgent first: a lower rank, then the longest wait, then the earliest due date. */
export function byUrgency<T extends ReportAction | ReportWaiting>(rank: (row: T) => number) {
  return (a: T, b: T): number =>
    rank(a) - rank(b) ||
    (a.severity ? SEVERITY_RANK[a.severity] : 4) - (b.severity ? SEVERITY_RANK[b.severity] : 4) ||
    (b.workingDaysSince ?? -1) - (a.workingDaysSince ?? -1) ||
    (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
    a.title.localeCompare(b.title, 'id');
}
