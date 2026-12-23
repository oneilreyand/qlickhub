import { z } from 'zod';
import { TaskBlockerCategorySchema } from './blocker.js';
import { TaskEffortSchema } from './task.js';
import { BugEnvironmentSchema, BugSeveritySchema } from './bug.js';

/**
 * LEADER-PIPELINE-HUB P1 (ADR-045): SDLC pipeline and Feature health for the Workspaces a leader
 * (Owner/Admin) manages. Computed by the backend; every status carries traceable reasons.
 */

export const LEADER_PIPELINE_STAGES = [
  'plan',
  'prd',
  'task',
  'dev',
  'review',
  'qa',
  'release',
  'prodVerify',
  'monitor',
] as const;
export const LeaderPipelineStageSchema = z.enum(LEADER_PIPELINE_STAGES);
export type LeaderPipelineStage = z.infer<typeof LeaderPipelineStageSchema>;

/** Indonesian stage names shown to leaders (same as the Leader Hub columns). */
export const LEADER_PIPELINE_STAGE_LABELS: Record<LeaderPipelineStage, string> = {
  plan: 'Plan',
  prd: 'PRD',
  task: 'Task',
  dev: 'Dev',
  review: 'Review',
  qa: 'QA',
  release: 'Rilis',
  prodVerify: 'Verif. Prod',
  monitor: 'Monitor',
};

/**
 * Days a Feature may stay in a stage before it counts as held ("Terhambat"). Defaults per
 * ADR-045; adjustable after the pilot.
 */
export const LEADER_STAGE_HELD_THRESHOLD_DAYS: Record<LeaderPipelineStage, number> = {
  plan: 7,
  prd: 7,
  task: 5,
  dev: 10,
  review: 3,
  qa: 5,
  release: 3,
  prodVerify: 3,
  monitor: 14,
};

/** `untracked` = Qlick Hub does not record this stage yet; never treated as done (DATA-005). */
export const LeaderStageCellSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('done') }),
  z.object({ state: z.literal('active'), days: z.number().int().min(0) }),
  z.object({ state: z.literal('held'), days: z.number().int().min(0) }),
  z.object({ state: z.literal('pending') }),
  z.object({ state: z.literal('untracked') }),
]);
export type LeaderStageCell = z.infer<typeof LeaderStageCellSchema>;

export const LeaderFeatureHealthSchema = z.enum(['blocked', 'at_risk', 'on_track']);
export type LeaderFeatureHealth = z.infer<typeof LeaderFeatureHealthSchema>;

export const LeaderHealthReasonCodeSchema = z.enum([
  'open_blocker',
  'stage_held',
  'subtask_late',
  /** Past or near its due date, but someone else has to act first (ADR-055). */
  'subtask_waiting',
  'subtask_at_risk',
  'changes_requested_repeated',
  'severe_bug_open',
  'subtask_unplanned',
  'assignee_over_capacity',
]);
export type LeaderHealthReasonCode = z.infer<typeof LeaderHealthReasonCodeSchema>;

export const LeaderHealthReasonSchema = z.object({
  code: LeaderHealthReasonCodeSchema,
  /** Indonesian sentence shown to the leader. */
  message: z.string(),
  taskId: z.string().uuid().nullable(),
  blockerId: z.string().uuid().nullable(),
  bugId: z.string().uuid().nullable(),
});
export type LeaderHealthReason = z.infer<typeof LeaderHealthReasonSchema>;

export const LeaderPipelineFeatureSchema = z.object({
  featureId: z.string().uuid(),
  featureName: z.string(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  currentStage: LeaderPipelineStageSchema,
  stages: z.record(LeaderPipelineStageSchema, LeaderStageCellSchema),
  health: LeaderFeatureHealthSchema,
  reasons: z.array(LeaderHealthReasonSchema),
});
export type LeaderPipelineFeature = z.infer<typeof LeaderPipelineFeatureSchema>;

export const LeaderOpenBlockerSchema = z.object({
  id: z.string().uuid(),
  taskId: z.string().uuid(),
  taskTitle: z.string(),
  featureId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  category: TaskBlockerCategorySchema,
  description: z.string(),
  ageDays: z.number().int().min(0),
  picUserId: z.string().uuid(),
  picName: z.string(),
  /** LEADER-PIPELINE-HUB P4: last "Ping PIC" and when the next one is allowed (null = now). */
  lastPingedAt: z.string().nullable(),
  nextPingAvailableAt: z.string().nullable(),
});
export type LeaderOpenBlocker = z.infer<typeof LeaderOpenBlockerSchema>;

/** LEADER-PIPELINE-HUB P3 (ADR-044): team load in effort points vs capacity, this week. */
export const LeaderTeamAreaKeySchema = z.enum([
  'frontend',
  'backend',
  'mobile',
  'fullstack',
  'developer',
  'qa',
  'po',
  'lead',
]);
export type LeaderTeamAreaKey = z.infer<typeof LeaderTeamAreaKeySchema>;

export const LEADER_TEAM_AREA_LABEL: Record<LeaderTeamAreaKey, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  mobile: 'Mobile',
  fullstack: 'Fullstack',
  developer: 'Developer',
  qa: 'QA',
  po: 'PO',
  lead: 'Owner/Admin',
};

/* ---------------------------------------------------------------------------------------------
 * ROLE-WORKLOAD P2 (ADR-056 butir 6): who needs help this week, and why. A starting point to talk
 * about the plan, never a score or a ranking.
 * ------------------------------------------------------------------------------------------- */

/** How a person is measured. `other` = Owner, Admin, or PO who carries Subtasks themselves. */
export const LEADER_LOAD_ROLES = ['developer', 'qa', 'other'] as const;
export const LeaderLoadRoleSchema = z.enum(LEADER_LOAD_ROLES);
export type LeaderLoadRole = z.infer<typeof LeaderLoadRoleSchema>;

/** Safe percent per role; the rest is room for fixes, reviews, and retests. */
export const LEADER_LOAD_SAFE_LIMIT: Record<LeaderLoadRole, number> = {
  developer: 80,
  qa: 60,
  other: 80,
};

/** Work waiting for longer than this many working days means the person needs help (W3). */
export const LEADER_QUEUE_LIMIT_WORKING_DAYS = 2;

export const leaderLoadRole = (area: LeaderTeamAreaKey): LeaderLoadRole =>
  area === 'qa' ? 'qa' : area === 'po' || area === 'lead' ? 'other' : 'developer';

export const LeaderLoadLevelSchema = z.enum(['needs_help', 'full', 'safe', 'on_leave']);
export type LeaderLoadLevel = z.infer<typeof LeaderLoadLevelSchema>;

export const LEADER_LOAD_LEVEL_LABEL: Record<LeaderLoadLevel, string> = {
  needs_help: 'Perlu dibantu',
  full: 'Penuh',
  safe: 'Aman',
  on_leave: 'Cuti',
};

export const LeaderLoadStatusSchema = z.object({
  level: LeaderLoadLevelSchema,
  /** Why, ready to show, e.g. "Beban 111% dan bug Critical menunggu 3 hari kerja". */
  message: z.string(),
  reasons: z.array(
    z.enum([
      'over_capacity',
      'above_safe_limit',
      'within_safe_limit',
      'on_leave',
      'bug_waiting',
      'returned_waiting',
      'review_waiting',
      'retest_waiting',
    ]),
  ),
});
export type LeaderLoadStatus = z.infer<typeof LeaderLoadStatusSchema>;

export const LeaderTeamMemberLoadSchema = z.object({
  userId: z.string().uuid(),
  name: z.string(),
  area: LeaderTeamAreaKeySchema,
  /** Active Workspaces of this person (all of them, not only the ones the leader leads). */
  workspaceCount: z.number().int().min(0),
  /**
   * ROLE-WORKLOAD (ADR-056): points still left ÷ capacity still left in the week × 100, across all
   * their Workspaces. A week that is over shows its plan.
   */
  percent: z.number().int().min(0),
  weeklyCapacityPoints: z.number().int(),
  /** Unfinished Subtasks this week without effort (not counted). */
  unmeasuredCount: z.number().int().min(0),
  /** QA Subtasks this week that wait for Developers (not counted). */
  waitingForDeveloperCount: z.number().int().min(0),
  /** Queues only count for this week: their age says nothing about another one. */
  status: LeaderLoadStatusSchema,
});
export type LeaderTeamMemberLoad = z.infer<typeof LeaderTeamMemberLoadSchema>;

export const LeaderTeamLoadSchema = z.object({
  weekFrom: z.string(),
  weekTo: z.string(),
  areas: z.array(
    z.object({
      key: LeaderTeamAreaKeySchema,
      label: z.string(),
      percent: z.number().int().min(0),
      memberCount: z.number().int().min(0),
    }),
  ),
  members: z.array(LeaderTeamMemberLoadSchema),
});
export type LeaderTeamLoad = z.infer<typeof LeaderTeamLoadSchema>;

export const LeaderPipelineSummarySchema = z.object({
  generatedAt: z.string(),
  workspaces: z.array(z.object({ id: z.string().uuid(), name: z.string() })),
  stats: z.object({
    activeFeatures: z.number().int().min(0),
    onTrack: z.number().int().min(0),
    atRisk: z.number().int().min(0),
    blocked: z.number().int().min(0),
    openBlockers: z.number().int().min(0),
    openBlockerAverageAgeDays: z.number().int().min(0),
  }),
  features: z.array(LeaderPipelineFeatureSchema),
  openBlockers: z.array(LeaderOpenBlockerSchema),
  teamLoad: LeaderTeamLoadSchema,
});
export type LeaderPipelineSummary = z.infer<typeof LeaderPipelineSummarySchema>;

export const LEADER_PIPELINE_WEEKS = ['previous', 'current', 'next'] as const;
export const LeaderPipelineWeekSchema = z.enum(LEADER_PIPELINE_WEEKS);
export type LeaderPipelineWeek = z.infer<typeof LeaderPipelineWeekSchema>;

export const LeaderPipelineQuerySchema = z.object({
  /** Comma-separated Workspace ids; defaults to every Workspace the actor leads. */
  workspaceIds: z
    .string()
    .optional()
    .transform((value) =>
      value
        ? value
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean)
        : [],
    )
    .pipe(z.array(z.string().uuid())),
  /** Week used for team load and "over capacity" (AC-2.2); stages and health stay current. */
  week: LeaderPipelineWeekSchema.default('current'),
});
export type LeaderPipelineQuery = z.infer<typeof LeaderPipelineQuerySchema>;

/**
 * LEADER-PIPELINE-HUB P6 (ADR-045): flow metrics over Subtasks completed inside the window, from
 * `tasks.completed_at` and status changes in `task_activity`. Subtasks without recorded status
 * history are counted in throughput/lead time but left out of cycle and stage times (DATA-005).
 */
export const LeaderFlowQuerySchema = z.object({
  workspaceIds: z
    .string()
    .optional()
    .transform((value) =>
      value
        ? value
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean)
        : [],
    )
    .pipe(z.array(z.string().uuid())),
  timeframe: z.enum(['week', 'month', 'quarter', 'all']).default('month'),
});
export type LeaderFlowQuery = z.input<typeof LeaderFlowQuerySchema>;

const DurationStatsSchema = z.object({
  /** Days, one decimal; null when there is no sample. */
  medianDays: z.number().nullable(),
  p85Days: z.number().nullable(),
  sampleSize: z.number().int().min(0),
});
export type LeaderFlowDurationStats = z.infer<typeof DurationStatsSchema>;

export const LeaderFlowStageSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'in_review', 'changes_requested']),
  medianDays: z.number().nullable(),
  sampleSize: z.number().int().min(0),
});
export type LeaderFlowStage = z.infer<typeof LeaderFlowStageSchema>;

const OnTimeGroupSchema = z.object({
  onTime: z.number().int().min(0),
  late: z.number().int().min(0),
  /** onTime / (onTime + late) × 100, rounded; null when nothing had a due date. */
  percent: z.number().int().min(0).max(100).nullable(),
});

/**
 * ROLE-REPORTS (ADR-055): on time per group, never per person. Developer work is judged by its last
 * hand-off to QA, QA work by its completion.
 */
export const LeaderOnTimeGroupsSchema = z.object({
  developer: OnTimeGroupSchema,
  qa: OnTimeGroupSchema,
  /** Late QA Subtasks whose Developer work was only handed over after the due date. */
  lateAfterDeveloper: z.number().int().min(0),
  /** Developer Subtasks without a recorded hand-off, judged by completion instead (DATA-005). */
  submittedDateUnknown: z.number().int().min(0),
});
export type LeaderOnTimeGroups = z.infer<typeof LeaderOnTimeGroupsSchema>;

export const LeaderFlowMetricsSchema = z.object({
  timeframe: z.enum(['week', 'month', 'quarter', 'all']),
  from: z.string().nullable(),
  to: z.string(),
  /** Throughput: Subtasks completed inside the window. */
  completed: z.number().int().min(0),
  throughputByWeek: z.array(z.object({ weekStart: z.string(), count: z.number().int().min(0) })),
  /** Created → done. */
  leadTime: DurationStatsSchema,
  /** First move to `in_progress` → done; Subtasks without that event are excluded. */
  cycleTime: DurationStatsSchema.extend({ withoutStartEvent: z.number().int().min(0) }),
  stages: z.array(LeaderFlowStageSchema),
  onTime: LeaderOnTimeGroupsSchema.extend({
    onTime: z.number().int().min(0),
    late: z.number().int().min(0),
    withoutDueDate: z.number().int().min(0),
    /** onTime / (onTime + late) × 100, rounded; null when nothing had a due date. */
    percent: z.number().nullable(),
  }),
});
export type LeaderFlowMetrics = z.infer<typeof LeaderFlowMetricsSchema>;

/* ---------------------------------------------------------------------------------------------
 * LEADER-PIPELINE-HUB P8 (AC-8.1, AC-8.2): weekly workload per member for the "Beban kerja" tab.
 * Percentages follow ADR-044 (effort points vs capacity across all of a person's Workspaces).
 * Subtask titles are only returned for Workspaces the leader leads (AUTH-011 redaction).
 * ------------------------------------------------------------------------------------------- */

export const LEADER_WORKLOAD_WEEK_COUNTS = [4, 8] as const;

export const LeaderWorkloadQuerySchema = z.object({
  /** Comma-separated Workspace ids; defaults to every Workspace the actor leads. */
  workspaceIds: z
    .string()
    .optional()
    .transform((value) =>
      value
        ? value
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean)
        : [],
    )
    .pipe(z.array(z.string().uuid())),
  /** Number of weeks starting with the current week. */
  weeks: z
    .enum(['4', '8'])
    .default('4')
    .transform((value) => Number(value) as (typeof LEADER_WORKLOAD_WEEK_COUNTS)[number]),
});
export type LeaderWorkloadQuery = z.input<typeof LeaderWorkloadQuerySchema>;

export const LeaderWorkloadCellSchema = z.object({
  weekFrom: z.string(),
  percent: z.number().int().min(0),
  /** Every working day this person has left in the week is time off. */
  onLeave: z.boolean(),
  /** Unfinished Subtasks in this week without effort (not counted in percent). */
  unmeasuredCount: z.number().int().min(0),
  /** QA Subtasks in this week that wait for Developers (not counted in percent). */
  waitingForDeveloperCount: z.number().int().min(0),
});
export type LeaderWorkloadCell = z.infer<typeof LeaderWorkloadCellSchema>;

export const LeaderWorkloadSubtaskSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  featureId: z.string().uuid(),
  featureTitle: z.string(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  effort: TaskEffortSchema.nullable(),
  startDate: z.string(),
  dueDate: z.string(),
  status: z.string(),
  /** Unfinished, not with QA, and past its due date (ROLE-WORKLOAD AC-1.8). */
  isOverdue: z.boolean(),
});
export type LeaderWorkloadSubtask = z.infer<typeof LeaderWorkloadSubtaskSchema>;

/** ROLE-WORKLOAD P2: work that arrives by itself and has no effort points, one row each. */
export const LeaderQueueItemSchema = z.object({
  kind: z.enum(['bug', 'returned', 'review', 'retest']),
  /** The Bug, or the Developer Subtask that was returned or waits for a review. */
  id: z.string().uuid(),
  title: z.string(),
  featureId: z.string().uuid().nullable(),
  featureTitle: z.string().nullable(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  severity: BugSeveritySchema.nullable(),
  /** Since when it waits, in the calendar of its Workspace; null when that was not recorded. */
  since: z.string().nullable(),
  waitingWorkingDays: z.number().int().min(0).nullable(),
  /** People who can take it: more than one when several QA hold the same Feature. */
  sharedBy: z.number().int().min(1),
});
export type LeaderQueueItem = z.infer<typeof LeaderQueueItemSchema>;

/** "Perbaikan": Bugs assigned to the person and Subtasks QA returned to them. */
export const LeaderFixQueueSchema = z.object({
  bugs: z.number().int().min(0),
  returned: z.number().int().min(0),
  /** The most severe Bugs in it, e.g. 1 Critical. */
  worst: z.object({ severity: BugSeveritySchema, count: z.number().int().min(1) }).nullable(),
  oldestWorkingDays: z.number().int().min(0).nullable(),
});
export type LeaderFixQueue = z.infer<typeof LeaderFixQueueSchema>;

/** "Antrean review, retest": what waits for this QA. */
export const LeaderCheckQueueSchema = z.object({
  reviews: z.number().int().min(0),
  retests: z.number().int().min(0),
  /** Reviews that another QA of the same Feature can take too. */
  shared: z.number().int().min(0),
  oldestWorkingDays: z.number().int().min(0).nullable(),
});
export type LeaderCheckQueue = z.infer<typeof LeaderCheckQueueSchema>;

export const LeaderWorkloadMemberSchema = z.object({
  userId: z.string().uuid(),
  name: z.string(),
  area: LeaderTeamAreaKeySchema,
  role: LeaderLoadRoleSchema,
  workspaceCount: z.number().int().min(0),
  status: LeaderLoadStatusSchema,
  weeks: z.array(LeaderWorkloadCellSchema),
  /**
   * This week's percent per Workspace; it adds up to `weeks[0].percent` apart from rounding.
   * Workspaces outside the leader's selection are one row without a name (AUTH-011).
   */
  workspaces: z.array(
    z.object({
      workspaceId: z.string().uuid().nullable(),
      workspaceName: z.string().nullable(),
      percent: z.number().int().min(0),
    }),
  ),
  fixes: LeaderFixQueueSchema,
  checks: LeaderCheckQueueSchema,
  /** "Uji ulang": retests and second or later reviews this person did this week. */
  repeatChecks: z.number().int().min(0),
  /** The rows behind `fixes` and `checks`, longest wait first; led Workspaces only. */
  queue: z.array(LeaderQueueItemSchema),
  /** Rows of `fixes` and `checks` in other Workspaces (counted, never named). */
  otherWorkspaceQueueCount: z.number().int().min(0),
  /**
   * "Lihat kerjaan": Subtasks scheduled in the range plus unfinished ones already overdue, only
   * from Workspaces the leader leads. Subtasks QA returned are in `queue`.
   */
  subtasks: z.array(LeaderWorkloadSubtaskSchema),
  /** Subtasks in the range from Workspaces the leader does not lead (counted, never named). */
  otherWorkspaceSubtaskCount: z.number().int().min(0),
});
export type LeaderWorkloadMember = z.infer<typeof LeaderWorkloadMemberSchema>;

export const LeaderWorkloadSchema = z.object({
  generatedAt: z.string(),
  weeks: z.array(z.object({ from: z.string(), to: z.string() })),
  /** What is left of the first week in the Workspaces shown. */
  thisWeek: z.object({
    /** On a weekend or a closing holiday the coming week is shown (ADR-056 butir 5). */
    isUpcoming: z.boolean(),
    /** Working days left, today included. */
    workingDaysLeft: z.array(z.string()),
    /** Holidays from today to the end of that week. */
    holidays: z.array(z.string()),
  }),
  /** Load of each group this week: points left ÷ capacity left of everyone in it. */
  groups: z.array(
    z.object({
      role: LeaderLoadRoleSchema,
      memberCount: z.number().int().min(1),
      percent: z.number().int().min(0),
      safeLimit: z.number().int(),
    }),
  ),
  /** Load per specialty of the first (current) week, same rules as the Ikhtisar panel. */
  areas: LeaderTeamLoadSchema.shape.areas,
  /** Perlu dibantu, Penuh, Aman, Cuti; then the highest load. */
  members: z.array(LeaderWorkloadMemberSchema),
  /** Distinct scheduled Subtasks in the range without effort ("beban belum diukur"). */
  unmeasuredSubtaskCount: z.number().int().min(0),
});
export type LeaderWorkload = z.infer<typeof LeaderWorkloadSchema>;

/* ---------------------------------------------------------------------------------------------
 * LEADER-PIPELINE-HUB P9 (AC-9.1, AC-9.2): "Hambatan" tab. The open list is the same list the
 * Ikhtisar shows; the 30-day pattern counts blockers per category, never per person.
 * ------------------------------------------------------------------------------------------- */

export const LeaderBlockerBoardQuerySchema = LeaderPipelineQuerySchema.pick({ workspaceIds: true });

export const LeaderBlockerBoardItemSchema = LeaderOpenBlockerSchema.extend({
  featureTitle: z.string(),
  /** Open for more than 72 hours ("Lebih dari 3 hari"). */
  overThreeDays: z.boolean(),
});
export type LeaderBlockerBoardItem = z.infer<typeof LeaderBlockerBoardItemSchema>;

export const LeaderBlockerBoardSchema = z.object({
  generatedAt: z.string(),
  stats: z.object({
    open: z.number().int().min(0),
    /** Workspaces that have at least one open blocker. */
    openWorkspaceCount: z.number().int().min(0),
    overThreeDays: z.number().int().min(0),
    /** Mean age of open blockers in days, one decimal; null when none are open. */
    averageOpenAgeDays: z.number().min(0).nullable(),
    resolvedLast30Days: z.number().int().min(0),
    /** Mean days from opened to resolved for those resolved in 30 days; null when none. */
    averageResolutionDays: z.number().min(0).nullable(),
  }),
  open: z.array(LeaderBlockerBoardItemSchema),
  /** Blockers opened in the last 30 days per category, most first; categories with 0 omitted. */
  pattern30Days: z.array(
    z.object({ category: TaskBlockerCategorySchema, count: z.number().int().min(1) }),
  ),
});
export type LeaderBlockerBoard = z.infer<typeof LeaderBlockerBoardSchema>;

/* ---------------------------------------------------------------------------------------------
 * LEADER-PIPELINE-HUB P12 (AC-12.1): one Feature from the Leader Hub. Read only; actions go to the
 * existing endpoints/pages (Ping PIC, Task Hub), nothing changes automatically (ADR-024).
 * ------------------------------------------------------------------------------------------- */

export const LEADER_SUBTASK_NOTES = ['blocked', 'late', 'unscheduled', 'done', 'none'] as const;
export const LeaderSubtaskNoteSchema = z.enum(LEADER_SUBTASK_NOTES);
export type LeaderSubtaskNote = z.infer<typeof LeaderSubtaskNoteSchema>;

export const LeaderFeatureDetailSchema = z.object({
  generatedAt: z.string(),
  feature: z.object({
    id: z.string().uuid(),
    title: z.string(),
    workspaceId: z.string().uuid(),
    workspaceName: z.string(),
    /** Who created the Feature and their Workspace role (usually the PO). */
    ownerName: z.string().nullable(),
    ownerRole: z.enum(['owner', 'admin', 'po', 'dev', 'qa']).nullable(),
    targetDate: z.string().nullable(),
    health: LeaderFeatureHealthSchema,
    currentStage: LeaderPipelineStageSchema,
    /** Date the Feature entered its current stage; earlier stage dates are not recorded. */
    currentStageSince: z.string().nullable(),
    stages: z.record(LeaderPipelineStageSchema, LeaderStageCellSchema),
  }),
  reasons: z.array(LeaderHealthReasonSchema),
  subtasks: z.array(
    z.object({
      id: z.string().uuid(),
      title: z.string(),
      deliveryArea: z.string().nullable(),
      assigneeId: z.string().uuid().nullable(),
      assigneeName: z.string().nullable(),
      effort: TaskEffortSchema.nullable(),
      startDate: z.string().nullable(),
      dueDate: z.string().nullable(),
      status: z.string(),
      note: LeaderSubtaskNoteSchema,
    }),
  ),
  openBlockers: z.array(LeaderOpenBlockerSchema),
});
export type LeaderFeatureDetail = z.infer<typeof LeaderFeatureDetailSchema>;

/**
 * LEADER-PIPELINE-HUB P10 (AC-10.1, AC-10.2): quality for the "Alur & Kualitas" tab. Counted per
 * Feature and per team, never per person (no individual ranking).
 */
export const LeaderQualityBoardQuerySchema = LeaderFlowQuerySchema;
export type LeaderQualityBoardQuery = z.input<typeof LeaderQualityBoardQuerySchema>;

const RateSchema = z.object({
  /** Percent, one decimal; null when the denominator is 0. */
  percent: z.number().min(0).max(100).nullable(),
  count: z.number().int().min(0),
  of: z.number().int().min(0),
});

export const LeaderQualityFeatureStatusSchema = z.enum(['active', 'released', 'done', 'canceled']);
export type LeaderQualityFeatureStatus = z.infer<typeof LeaderQualityFeatureStatusSchema>;

export const LeaderQualityFeatureRowSchema = z.object({
  featureId: z.string().uuid(),
  title: z.string(),
  workspaceId: z.string().uuid(),
  workspaceName: z.string(),
  stagingBugs: z.number().int().min(0),
  productionBugs: z.number().int().min(0),
  reopenedBugs: z.number().int().min(0),
  status: LeaderQualityFeatureStatusSchema,
  /** Pipeline stage while active (same as Ikhtisar); null otherwise. */
  currentStage: LeaderPipelineStageSchema.nullable(),
  /** Active approved release decision date when released. */
  releasedAt: z.string().nullable(),
});
export type LeaderQualityFeatureRow = z.infer<typeof LeaderQualityFeatureRowSchema>;

export const LeaderQualityBoardSchema = z.object({
  timeframe: z.enum(['week', 'month', 'quarter', 'all']),
  from: z.string().nullable(),
  to: z.string(),
  stagingBugs: z.number().int().min(0),
  productionBugs: z.number().int().min(0),
  /** Production bugs out of all bugs reported in the window. */
  defectEscape: RateSchema,
  /** Bugs reopened after a fix out of bugs that were fixed at least once. */
  reopen: RateSchema,
  /** Subtasks done in the window that never went to "Perlu revisi", out of those with status history. */
  firstPass: RateSchema.extend({ withoutHistory: z.number().int().min(0) }),
  /** Bugs reported per week (Monday, workspace time); at most the last 13 weeks. */
  bugsByWeek: z.array(
    z.object({
      weekStart: z.string(),
      staging: z.number().int().min(0),
      production: z.number().int().min(0),
    }),
  ),
  features: z.array(LeaderQualityFeatureRowSchema),
});
export type LeaderQualityBoard = z.infer<typeof LeaderQualityBoardSchema>;

/* ---------------------------------------------------------------------------------------------
 * LEADER-PIPELINE-HUB P11 (AC-11.1, AC-11.2): "Laporan tim". One weekly or monthly period in the
 * time zone of the first led Workspace (same rule as the workload tab). The backend returns facts;
 * the page turns them into editable sentences. States at the period end (open blockers, open
 * critical/high bugs) are read as of the period end; "Kapasitas minggu depan" is the week after it.
 * ------------------------------------------------------------------------------------------- */

export const LEADER_TEAM_REPORT_PERIODS = ['weekly', 'monthly'] as const;
export const LeaderTeamReportPeriodSchema = z.enum(LEADER_TEAM_REPORT_PERIODS);
export type LeaderTeamReportPeriod = z.infer<typeof LeaderTeamReportPeriodSchema>;

export const LeaderTeamReportQuerySchema = LeaderPipelineQuerySchema.pick({
  workspaceIds: true,
}).extend({
  period: LeaderTeamReportPeriodSchema.default('weekly'),
  /** Any day inside the wanted period (YYYY-MM-DD); defaults to today. */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)))
    .optional(),
});
export type LeaderTeamReportQuery = z.input<typeof LeaderTeamReportQuerySchema>;

export const LeaderTeamReportBlockerSchema = z.object({
  id: z.string().uuid(),
  taskTitle: z.string(),
  category: TaskBlockerCategorySchema,
  description: z.string(),
  picName: z.string(),
  /** Whole days open at the period end. */
  ageDays: z.number().int().min(0),
  /** Open for more than 72 hours at the period end. */
  overThreeDays: z.boolean(),
});
export type LeaderTeamReportBlocker = z.infer<typeof LeaderTeamReportBlockerSchema>;

export const LeaderTeamReportSchema = z.object({
  generatedAt: z.string(),
  timeZone: z.string(),
  period: z.object({
    type: LeaderTeamReportPeriodSchema,
    from: z.string(),
    to: z.string(),
    /** The period contains today: states are "now", and there is no next period yet. */
    isCurrent: z.boolean(),
    previousDate: z.string(),
    nextDate: z.string().nullable(),
  }),
  workspaces: z.array(z.object({ id: z.string().uuid(), name: z.string() })),
  /** Approved, not cancelled releases decided inside the period (one row per Feature). */
  released: z.array(
    z.object({
      featureId: z.string().uuid(),
      title: z.string(),
      workspaceName: z.string(),
      releasedAt: z.string(),
      /** Production bugs reported after the release, up to the period end. */
      productionBugsSinceRelease: z.number().int().min(0),
    }),
  ),
  /** Subtasks completed inside the period, judged by the ADR-055 rule. */
  subtasksDone: LeaderOnTimeGroupsSchema.extend({
    count: z.number().int().min(0),
    onTime: z.number().int().min(0),
    late: z.number().int().min(0),
    withoutDueDate: z.number().int().min(0),
    onTimePercent: z.number().int().min(0).max(100).nullable(),
  }),
  /** Developer Subtasks waiting for QA review at the period end, longest wait first. */
  waitingReview: z.object({
    count: z.number().int().min(0),
    /** Working days since the hand-off; null when no hand-off date is recorded. */
    oldestWorkingDays: z.number().int().min(0).nullable(),
    features: z.array(
      z.object({
        featureId: z.string().uuid(),
        title: z.string(),
        workspaceName: z.string(),
        count: z.number().int().min(1),
        oldestWorkingDays: z.number().int().min(0).nullable(),
      }),
    ),
  }),
  /** Blockers open at the period end, grouped per Feature (most blockers first). */
  blockedFeatures: z.array(
    z.object({
      featureId: z.string().uuid(),
      title: z.string(),
      workspaceName: z.string(),
      /** Current Ikhtisar stage; only for the current period. */
      currentStage: LeaderPipelineStageSchema.nullable(),
      blockers: z.array(LeaderTeamReportBlockerSchema),
    }),
  ),
  /** Blockers resolved inside the period. */
  blockersResolved: z.object({
    count: z.number().int().min(0),
    averageDays: z.number().min(0).nullable(),
  }),
  /** Current period only: at-risk/blocked Features without an open blocker, first reason. */
  atRiskFeatures: z.array(
    z.object({
      featureId: z.string().uuid(),
      title: z.string(),
      workspaceName: z.string(),
      health: LeaderFeatureHealthSchema,
      currentStage: LeaderPipelineStageSchema,
      reason: z.string().nullable(),
    }),
  ),
  /** Critical/high bugs open at the period end, critical first. */
  openCriticalHighBugs: z.array(
    z.object({
      id: z.string().uuid(),
      title: z.string(),
      severity: BugSeveritySchema,
      environment: BugEnvironmentSchema,
      featureId: z.string().uuid(),
      featureTitle: z.string(),
      ageDays: z.number().int().min(0),
    }),
  ),
  /** Team load (ADR-044 engine) for the week after the period and who is off all that week. */
  nextWeek: z.object({
    from: z.string(),
    to: z.string(),
    areas: LeaderTeamLoadSchema.shape.areas,
    onLeave: z.array(z.object({ name: z.string(), area: LeaderTeamAreaKeySchema })),
  }),
});
export type LeaderTeamReport = z.infer<typeof LeaderTeamReportSchema>;
