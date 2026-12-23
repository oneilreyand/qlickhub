import { z } from 'zod';
import { CapacitySourceSchema } from './capacity.js';
import { WorkspaceRoleSchema } from './workspace.js';
import { TaskEffortSchema, TaskStatusSchema } from './task.js';
import { BugSeveritySchema } from './bug.js';
import { IsoDateSchema } from './workCalendar.js';
import { RelatedTaskSchema, TaskRelationTypeSchema } from './taskRelation.js';

/**
 * MY-WORK-REPORT P1 + P2 (ADR-044): the caller's own work across their active Workspaces.
 * Everything is computed by the backend with the calendar of each task's Workspace.
 */

export const WORK_PUNCTUALITIES = [
  'on_time',
  'finished_late',
  'late',
  'at_risk',
  /** ROLE-REPORTS (ADR-055): handed over, or not testable yet; someone else has to act first. */
  'waiting_on_others',
  'on_track',
  'unscheduled',
] as const;
export const WorkPunctualitySchema = z.enum(WORK_PUNCTUALITIES);
export type WorkPunctuality = z.infer<typeof WorkPunctualitySchema>;

/** Longest period one report may cover (performance guard, breakdown §3). */
export const MY_WORK_REPORT_MAX_DAYS = 92;

export const WorkRiskReasonSchema = z.enum([
  'due_soon_not_started',
  'time_mostly_used_not_started',
  'open_blocker',
  'completion_date_unknown',
  /** Developer work finished without a recorded hand-off to QA; judged by completion instead. */
  'submitted_date_unknown',
  /** Handed to QA after the due date; `daysLate` stops counting at the hand-off. */
  'submitted_late',
  /** QA work finished late because the last Developer Subtask was handed over after the due date. */
  'developer_ready_after_due',
  /** Feature only: an open Subtask is late, blocked, or close to its due date and not started. */
  'subtask_at_risk',
  /** Feature only: a critical or high Bug is still open. */
  'severe_bug',
]);
export type WorkRiskReason = z.infer<typeof WorkRiskReasonSchema>;

/**
 * MY-WORK-REPORT P3 (ADR-044 butir 5): time fairness of one task's plan. The planned working days
 * are compared with the median actual working days of finished Subtasks of the same effort in the
 * same Workspace (last 90 days, at least 5 samples). Never compares people.
 */
export const EFFORT_BASELINE_WINDOW_DAYS = 90;
export const EFFORT_BASELINE_MIN_SAMPLES = 5;
export const TIME_FAIRNESS_TIGHT_BELOW = 0.7;
export const TIME_FAIRNESS_LOOSE_ABOVE = 1.5;

export const TimeFairnessLevelSchema = z.enum([
  'tight',
  'fair',
  'loose',
  'insufficient_data',
  'not_applicable',
]);
export type TimeFairnessLevel = z.infer<typeof TimeFairnessLevelSchema>;

export const TimeFairnessSchema = z.object({
  level: TimeFairnessLevelSchema,
  /** planned ÷ median, rounded to 1 decimal; null when not computed. */
  ratio: z.number().nullable(),
  plannedWorkingDays: z.number().int().nullable(),
  medianWorkingDays: z.number().nullable(),
  sampleCount: z.number().int().min(0),
});
export type TimeFairness = z.infer<typeof TimeFairnessSchema>;

export const EffortBaselineSchema = z.object({
  workspaceId: z.string().uuid(),
  windowDays: z.number().int(),
  minSamples: z.number().int(),
  efforts: z.record(
    TaskEffortSchema,
    z.object({ medianWorkingDays: z.number().nullable(), sampleCount: z.number().int().min(0) }),
  ),
});
export type EffortBaseline = z.infer<typeof EffortBaselineSchema>;

/** Kind of work (ROLE-REPORTS): Developer Subtask, QA Subtask, or a Feature being planned. */
export const ReportRoleSchema = z.enum(['developer', 'qa', 'planner']);
export type ReportRole = z.infer<typeof ReportRoleSchema>;

/** Who has to act first when an item is `waiting_on_others`. */
export const WorkWaitingOnSchema = z.object({
  role: z.enum(['qa', 'developer']),
  /** Developer Subtasks handed to QA, only when waiting on Developers. */
  ready: z.number().int().min(0).nullable(),
  total: z.number().int().min(0).nullable(),
});
export type WorkWaitingOn = z.infer<typeof WorkWaitingOnSchema>;

export const MyWorkItemSchema = z.object({
  taskId: z.string().uuid(),
  kind: z.enum(['subtask', 'feature']),
  role: ReportRoleSchema,
  title: z.string(),
  featureId: z.string().uuid().nullable(),
  featureName: z.string().nullable(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  status: TaskStatusSchema,
  effort: TaskEffortSchema.nullable(),
  startDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  /** Completion date in the Workspace time zone. */
  completedDate: z.string().nullable(),
  /** Last hand-off to QA (`in_review`) of Developer work, in the Workspace time zone. */
  submittedDate: z.string().nullable(),
  waitingOn: WorkWaitingOnSchema.nullable(),
  punctuality: WorkPunctualitySchema,
  /** Calendar days past due (late or finished late). */
  daysLate: z.number().int().nullable(),
  reasons: z.array(WorkRiskReasonSchema),
  openBlockerCount: z.number().int().min(0),
  timeFairness: TimeFairnessSchema,
});
export type MyWorkItem = z.infer<typeof MyWorkItemSchema>;

export const MyWorkLoadDaySchema = z.object({
  date: z.string(),
  segments: z.array(z.object({ workspaceId: z.string().uuid(), percent: z.number().int() })),
  totalPercent: z.number().int(),
  /** Tasks contributing on this day, largest share first (only listed when over 100%). */
  causeTaskIds: z.array(z.string().uuid()),
});
export type MyWorkLoadDay = z.infer<typeof MyWorkLoadDaySchema>;

/**
 * ROLE-WORKLOAD (ADR-056): days before `today` show the plan; from `today` on, only work that is
 * still left (overdue work included).
 */
export const MyWorkLoadSchema = z.object({
  /** The date that separates plan from work still left. */
  today: z.string(),
  weeklyCapacityPoints: z.number().int(),
  capacitySource: CapacitySourceSchema,
  dailyCapacityPoints: z.number(),
  days: z.array(MyWorkLoadDaySchema),
  /** Scheduled Subtasks without effort: shown as "beban belum diukur", never counted as 0. */
  unmeasuredTaskIds: z.array(z.string().uuid()),
  /** QA Subtasks left out of this week because Developers have not handed over yet. */
  waitingForDeveloperTaskIds: z.array(z.string().uuid()),
  /** Subtasks QA returned: fixes, listed apart from the planned work (not counted). */
  returnedTaskIds: z.array(z.string().uuid()),
  /** Time-off dates inside the period (not counted as working days). */
  timeOffDates: z.array(z.string()),
  /** Dates in `days` that are a holiday in every Workspace of the person that works that day. */
  holidayDates: z.array(z.string()),
});
export type MyWorkLoad = z.infer<typeof MyWorkLoadSchema>;

/**
 * MY-WORK-REPORT P4 (ADR-047): overlaps across Workspaces in the caller's own work. The caller's
 * own tasks are always shown in full; the other side of a relation is redacted when the caller
 * may not read it.
 */
export const MyCrossWorkspaceLinkSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('schedule_conflict'),
    id: z.string(),
    from: z.string(),
    to: z.string(),
    peakPercent: z.number().int(),
    taskIds: z.array(z.string().uuid()),
  }),
  z.object({
    kind: z.literal('dependency'),
    id: z.string().uuid(),
    blocker: RelatedTaskSchema,
    blocked: RelatedTaskSchema,
    /** The blocked task starts before the blocker is due and the blocker is not done. */
    startsBeforeDependencyDone: z.boolean(),
  }),
  z.object({
    kind: z.literal('related'),
    id: z.string().uuid(),
    type: TaskRelationTypeSchema,
    from: RelatedTaskSchema,
    to: RelatedTaskSchema,
  }),
]);
export type MyCrossWorkspaceLink = z.infer<typeof MyCrossWorkspaceLinkSchema>;

/**
 * ROLE-REPORTS (ADR-055): what each kind of work needs from the report. A person gets one section
 * per kind of work they do: their Workspace role, plus Subtasks a Planner executes themself.
 * `actions` and `waiting` describe the situation now; `completed` and the progress rows follow the
 * chosen period. Nothing here ranks or scores people.
 */
export const ReportActionCodeSchema = z.enum([
  'fix_review',
  'start_subtask',
  'continue_subtask',
  'fix_bug',
  'answer_question',
  'resolve_blocker',
  'review_subtask',
  'retest_bug',
  'test_subtask',
  'record_sign_off',
  'decide_release',
  'approve_brief',
  'complete_requirement',
  'schedule_feature',
]);
export type ReportActionCode = z.infer<typeof ReportActionCodeSchema>;

export const ReportWaitingCodeSchema = z.enum([
  'qa_review',
  'qa_retest',
  'answer',
  'blocker',
  'developer_ready',
  'developer_fix',
  'brief_approval',
]);
export type ReportWaitingCode = z.infer<typeof ReportWaitingCodeSchema>;

const ReportEntryBase = {
  id: z.string(),
  /** The page to open; for a QA review this is the reader's own QA Subtask. */
  subjectType: z.enum(['feature', 'subtask', 'bug']),
  subjectId: z.string().uuid(),
  title: z.string(),
  featureId: z.string().uuid().nullable(),
  featureName: z.string().nullable(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  dueDate: z.string().nullable(),
  punctuality: WorkPunctualitySchema.nullable(),
  daysLate: z.number().int().nullable(),
  /** Date it started waiting (hand-off, question, blocker, assignment), Workspace time zone. */
  since: z.string().nullable(),
  /** Working days passed after `since`, in the Workspace calendar. */
  workingDaysSince: z.number().int().min(0).nullable(),
  severity: BugSeveritySchema.nullable(),
  /** The person on the other side: who handed it over, or who has to act. */
  personName: z.string().nullable(),
  /** Quoted text written by a person: review notes, a question, a blocker. */
  note: z.string().nullable(),
  /** Reason computed by the backend. */
  detail: z.string().nullable(),
  readiness: z
    .object({ ready: z.number().int().min(0), total: z.number().int().min(0) })
    .nullable(),
};

export const ReportActionSchema = z.object({ code: ReportActionCodeSchema, ...ReportEntryBase });
export type ReportAction = z.infer<typeof ReportActionSchema>;
export const ReportWaitingSchema = z.object({ code: ReportWaitingCodeSchema, ...ReportEntryBase });
export type ReportWaiting = z.infer<typeof ReportWaitingSchema>;

export const ReportCardKeySchema = z.enum([
  'late',
  'at_risk',
  'waiting',
  'on_time',
  'to_review',
  'to_retest',
  'ready_to_test',
  'needs_action',
  'features_late',
  'features_at_risk',
  'ready_for_release',
]);
export type ReportCardKey = z.infer<typeof ReportCardKeySchema>;

export const ReportCompletedKeySchema = z.enum([
  'subtasks',
  'bug_fixes',
  'test_results',
  'reviews',
  'retests',
  'sign_offs',
  'features',
  'release_decisions',
  'answers',
]);
export type ReportCompletedKey = z.infer<typeof ReportCompletedKeySchema>;

/** Newest entries listed per completed kind; `count` is always the full number. */
export const REPORT_COMPLETED_LIMIT = 50;

export const ReportCompletedSchema = z.object({
  key: ReportCompletedKeySchema,
  count: z.number().int().min(0),
  items: z.array(
    z.object({
      id: z.string(),
      subjectType: z.enum(['feature', 'subtask', 'bug']),
      subjectId: z.string().uuid(),
      title: z.string(),
      workspaceId: z.string().uuid(),
      workspaceName: z.string(),
      date: z.string(),
    }),
  ),
});
export type ReportCompleted = z.infer<typeof ReportCompletedSchema>;

const CountOfSchema = z.object({
  done: z.number().int().min(0),
  total: z.number().int().min(0),
});

export const FeatureAttentionCodeSchema = z.enum([
  'open_blocker',
  'severe_bug',
  'release_decision',
  'unanswered_question',
  'brief_not_approved',
  'requirement_incomplete',
  'subtask_late',
  'subtask_not_started',
  'bug_waiting_retest',
  'not_broken_down',
]);
export type FeatureAttentionCode = z.infer<typeof FeatureAttentionCodeSchema>;

/** One active Feature as a Planner needs to see it. */
export const ReportFeatureProgressSchema = z.object({
  featureId: z.string().uuid(),
  title: z.string(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  dueDate: z.string().nullable(),
  punctuality: WorkPunctualitySchema,
  daysLate: z.number().int().nullable(),
  developer: CountOfSchema,
  qa: CountOfSchema,
  /** Whose turn it is. */
  holder: ReportRoleSchema,
  attention: z.array(
    z.object({ code: FeatureAttentionCodeSchema, count: z.number().int().min(1) }),
  ),
});
export type ReportFeatureProgress = z.infer<typeof ReportFeatureProgressSchema>;

export const SignOffHoldCodeSchema = z.enum([
  'waiting_developer',
  'brief_not_approved',
  'cycle_not_started',
  'bugs_unverified',
  'tests_failed',
  'tests_remaining',
  'criteria_untested',
  'evidence_missing',
  'ready_to_sign_off',
  'signed_off',
]);
export type SignOffHoldCode = z.infer<typeof SignOffHoldCodeSchema>;

/** Test progress of one Feature for the QA member who holds its QA Subtask. */
export const ReportTestProgressSchema = z.object({
  featureId: z.string().uuid(),
  qaSubtaskId: z.string().uuid(),
  title: z.string(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  dueDate: z.string().nullable(),
  developerReady: CountOfSchema,
  testCases: CountOfSchema,
  failed: z.number().int().min(0),
  untestedCriteria: z.number().int().min(0),
  hold: z.object({ code: SignOffHoldCodeSchema, count: z.number().int().min(0) }),
  signedOffDate: z.string().nullable(),
});
export type ReportTestProgress = z.infer<typeof ReportTestProgressSchema>;

export const ReportRoleSectionSchema = z.object({
  role: ReportRoleSchema,
  /** With the reader's own role in each Workspace. */
  workspaces: z.array(
    z.object({ id: z.string().uuid(), name: z.string(), role: WorkspaceRoleSchema }),
  ),
  cards: z.array(
    z.object({
      key: ReportCardKeySchema,
      value: z.number().int().min(0),
      /** Denominator, e.g. 5 of 6 finished on time. */
      total: z.number().int().min(0).nullable(),
    }),
  ),
  actions: z.array(ReportActionSchema),
  waiting: z.array(ReportWaitingSchema),
  completed: z.array(ReportCompletedSchema),
  /** Planner only. */
  featureProgress: z.array(ReportFeatureProgressSchema),
  /** Planner only: approved for release but not part of any product Release yet. */
  readyForRelease: z.array(
    z.object({
      featureId: z.string().uuid(),
      title: z.string(),
      workspaceId: z.string().uuid(),
      workspaceName: z.string(),
      approvedDate: z.string(),
    }),
  ),
  /** QA only. */
  testProgress: z.array(ReportTestProgressSchema),
  /** QA only: findings waiting for triage in the Workspaces where the reader is QA. */
  triageWaiting: z.number().int().min(0).nullable(),
});
export type ReportRoleSection = z.infer<typeof ReportRoleSectionSchema>;

export const MyWorkReportSchema = z.object({
  generatedAt: z.string(),
  period: z.object({ from: z.string(), to: z.string() }),
  workspaces: z.array(z.object({ id: z.string().uuid(), name: z.string() })),
  counts: z.record(WorkPunctualitySchema, z.number().int().min(0)),
  items: z.array(MyWorkItemSchema),
  load: MyWorkLoadSchema,
  crossWorkspace: z.array(MyCrossWorkspaceLinkSchema),
  roleSections: z.array(ReportRoleSectionSchema),
});
export type MyWorkReport = z.infer<typeof MyWorkReportSchema>;

export const MyWorkReportQuerySchema = z
  .object({
    from: IsoDateSchema,
    to: IsoDateSchema,
    workspaceId: z.string().uuid().optional(),
    punctuality: WorkPunctualitySchema.optional(),
    format: z.enum(['json', 'csv']).optional(),
  })
  .refine((value) => value.to >= value.from, {
    message: 'Tanggal akhir tidak boleh sebelum tanggal awal',
    path: ['to'],
  })
  .refine(
    (value) =>
      (Date.parse(`${value.to}T00:00:00Z`) - Date.parse(`${value.from}T00:00:00Z`)) / 86_400_000 <
      MY_WORK_REPORT_MAX_DAYS,
    { message: `Periode maksimal ${MY_WORK_REPORT_MAX_DAYS} hari`, path: ['to'] },
  );
export type MyWorkReportQuery = z.infer<typeof MyWorkReportQuerySchema>;
