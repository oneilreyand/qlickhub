import { z } from 'zod';
import { TicketChannelSchema } from './ticketChannel.js';
import {
  EvidenceMediaKindSchema,
  EvidencePreviewStatusSchema,
  CreateEvidenceLinkInputSchema,
  HttpsUrlSchema,
  TestResultEvidenceManifestSchema,
  TestResultEvidenceLinkSchema,
  TestResultEvidenceSchema,
  TestResultSchema,
  TestResultStatusSchema,
  TestRunSchema,
} from './testManagement.js';

const NonBlankTextSchema = z.string().trim().min(1);

export const BugSeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);
export type BugSeverity = z.infer<typeof BugSeveritySchema>;

/**
 * KPI labels for the stored severities (QA-KPI-DATA D1, ADR-054): values stay as stored; only the
 * displayed name follows the QA KPI 2027 classification.
 */
export const BUG_SEVERITY_KPI_LABELS: Record<BugSeverity, string> = {
  critical: 'Critical',
  high: 'Major',
  medium: 'Minor',
  low: 'Trivial',
};

/** Whether a Bug is inside the release scope (QA-012). `null` on older Bugs = not decided yet. */
export const BugScopeSchema = z.enum(['in_scope', 'out_of_scope']);
export type BugScope = z.infer<typeof BugScopeSchema>;

/**
 * Why a production / user-ticket Bug escaped QA (QA-KPI-DATA KD-P2, QA-012, ADR-054).
 * Always `null` for `qa_test` and `dev_finding` Bugs.
 */
export const BugEscapeCauseSchema = z.enum([
  'no_test_case',
  'test_case_not_executed',
  'test_case_inaccurate',
  'data_environment_difference',
  'outside_qa_scope',
  'other',
]);
export type BugEscapeCause = z.infer<typeof BugEscapeCauseSchema>;

export const BUG_ESCAPE_CAUSE_LABELS: Record<BugEscapeCause, string> = {
  no_test_case: 'Tidak ada Test Case',
  test_case_not_executed: 'Test Case belum dijalankan',
  test_case_inaccurate: 'Test Case kurang akurat',
  data_environment_difference: 'Perbedaan data / environment',
  outside_qa_scope: 'Di luar scope QA',
  other: 'Lainnya',
};

export const ESCAPE_CAUSES_REQUIRING_TEST_CASE: readonly BugEscapeCause[] = [
  'no_test_case',
  'test_case_inaccurate',
];

export const UpdateBugProductionFollowUpSchema = z
  .object({
    escapeCause: BugEscapeCauseSchema,
    escapeCauseNote: z.string().trim().max(5000).nullable().optional(),
    followUpTestCaseId: z.string().uuid().nullable().optional(),
    affectedUserCount: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.escapeCause === 'other' && !value.escapeCauseNote?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Catatan penyebab lolos wajib diisi saat memilih "Lainnya".',
        path: ['escapeCauseNote'],
      });
    }
    if (
      ESCAPE_CAUSES_REQUIRING_TEST_CASE.includes(value.escapeCause) &&
      !value.followUpTestCaseId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Test Case tindak lanjut wajib dipilih untuk penyebab tidak ada TC atau TC kurang akurat.',
        path: ['followUpTestCaseId'],
      });
    }
  });
export type UpdateBugProductionFollowUpInput = z.infer<typeof UpdateBugProductionFollowUpSchema>;

export const BugStatusSchema = z.enum([
  'needs_triage',
  'open',
  'in_progress',
  'resolved',
  'verified',
  'reopened',
  'rejected',
]);
export type BugStatus = z.infer<typeof BugStatusSchema>;

export const BugEnvironmentSchema = z.enum(['development', 'staging', 'production']);
export type BugEnvironment = z.infer<typeof BugEnvironmentSchema>;

/** Where a Bug came from (BUG-SOURCES, ADR-048). */
export const BugSourceSchema = z.enum(['dev_finding', 'qa_test', 'production', 'user_ticket']);
export type BugSource = z.infer<typeof BugSourceSchema>;

/** Why triage rejected a Bug; only set when `status = 'rejected'`. */
export const BugTriageOutcomeSchema = z.enum(['duplicate', 'not_a_bug']);
export type BugTriageOutcome = z.infer<typeof BugTriageOutcomeSchema>;

export const BugResolutionEventSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  sequence: z.number().int().positive(),
  candidateFingerprint: NonBlankTextSchema.max(255),
  resolutionNotes: NonBlankTextSchema.max(20000),
  resolvedBy: z.string().uuid(),
  resolvedAt: z.string().datetime(),
});
export type BugResolutionEvent = z.infer<typeof BugResolutionEventSchema>;
export const BugRetestAttemptOutcomeSchema = z.enum(['verified', 'reopened']);
export const BugRetestAttemptSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  resolutionEventId: z.string().uuid(),
  testResultId: z.string().uuid(),
  outcome: BugRetestAttemptOutcomeSchema,
  attemptedBy: z.string().uuid(),
  attemptedAt: z.string().datetime(),
});
export type BugRetestAttempt = z.infer<typeof BugRetestAttemptSchema>;
export const CreateBugResolutionEventSchema = z.object({
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  candidateFingerprint: NonBlankTextSchema.max(255),
  resolutionNotes: NonBlankTextSchema.max(20000),
  evidenceLinks: z.array(CreateEvidenceLinkInputSchema).max(20).default([]),
});
export type CreateBugResolutionEventInput = z.infer<typeof CreateBugResolutionEventSchema>;
export const CreateBugRetestAttemptSchema = z.object({
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  testResultId: z.string().uuid(),
});
export type CreateBugRetestAttemptInput = z.infer<typeof CreateBugRetestAttemptSchema>;
/**
 * QA/Owner/Admin triage of a `needs_triage` Bug (BUG-SOURCES BI-P2, ADR-048).
 * `accept` opens the Bug for a Developer; `duplicate` and `not_a_bug` reject it.
 */
export const TriageBugSchema = z.discriminatedUnion('outcome', [
  z.object({
    outcome: z.literal('accept'),
    severity: BugSeveritySchema,
    /** QA-012: the triager decides whether the Bug is in the release scope. */
    scope: BugScopeSchema,
    assigneeId: z.string().uuid(),
    /** Required for `dev_finding` and `qa_test` Bugs; optional for `production`/`user_ticket`. */
    requirementId: z.string().uuid().nullable().optional(),
  }),
  z.object({
    outcome: z.literal('duplicate'),
    duplicateOfBugId: z.string().uuid(),
    note: NonBlankTextSchema.max(2000).optional(),
  }),
  z.object({
    outcome: z.literal('not_a_bug'),
    note: NonBlankTextSchema.max(2000),
  }),
]);
export type TriageBugInput = z.infer<typeof TriageBugSchema>;

/**
 * BUG-SOURCES (QA-011): the Requirements a triager may pick when accepting a `needs_triage` Bug —
 * those linked to the Bug's Feature or its Subtasks, the same set `POST …/triage` accepts. Only the
 * code and title are exposed, so a triager outside the Feature does not gain task read access.
 */
export const BugTriageRequirementOptionSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  title: z.string(),
});
export type BugTriageRequirementOption = z.infer<typeof BugTriageRequirementOptionSchema>;
export const BugTriageOptionsSchema = z.object({
  requirements: z.array(BugTriageRequirementOptionSchema),
});
export type BugTriageOptions = z.infer<typeof BugTriageOptionsSchema>;

export const ReopenBugSchema = z.object({
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  reason: NonBlankTextSchema.max(2000),
});
export type ReopenBugInput = z.infer<typeof ReopenBugSchema>;
export const BugRetestTimelineAttemptSchema = BugRetestAttemptSchema.extend({
  result: TestResultSchema,
  evidenceManifests: z.array(TestResultEvidenceManifestSchema),
});
export type BugRetestTimelineAttempt = z.infer<typeof BugRetestTimelineAttemptSchema>;
export const BugRetestHistorySchema = z.object({
  resolutionEvents: z.array(BugResolutionEventSchema),
  retestAttempts: z.array(BugRetestTimelineAttemptSchema),
  cycles: z.array(
    z.object({
      sequence: z.number().int().positive(),
      resolutionEvent: BugResolutionEventSchema,
      evidenceLinks: z.array(z.lazy(() => BugEvidenceLinkSchema)),
      retestAttempt: BugRetestTimelineAttemptSchema.nullable(),
    }),
  ),
});
export type BugRetestHistory = z.infer<typeof BugRetestHistorySchema>;

export const CreateBugRetestRunSchema = z.object({
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
});
export type CreateBugRetestRunInput = z.infer<typeof CreateBugRetestRunSchema>;

export const BugRetestRunSchema = z.object({
  bugId: z.string().uuid(),
  resolutionEventId: z.string().uuid(),
  qaSubtaskId: z.string().uuid(),
  reused: z.boolean(),
  testRun: TestRunSchema,
});
export type BugRetestRun = z.infer<typeof BugRetestRunSchema>;

export const BugEvidenceStageSchema = z.enum(['triage', 'resolution', 'legacy_unassigned']);
export type BugEvidenceStage = z.infer<typeof BugEvidenceStageSchema>;

export const BugEvidenceLinkSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  url: HttpsUrlSchema,
  provider: NonBlankTextSchema.max(64),
  mediaKind: EvidenceMediaKindSchema,
  label: z.string().nullable(),
  addedBy: z.string().uuid(),
  addedAt: z.string().datetime(),
  normalizedUrl: HttpsUrlSchema,
  previewStatus: EvidencePreviewStatusSchema,
  evidenceStage: BugEvidenceStageSchema,
  resolutionEventId: z.string().uuid().nullable(),
});
export type BugEvidenceLink = z.infer<typeof BugEvidenceLinkSchema>;

export const CreateBugEvidenceLinkSchema = z.object({
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  url: HttpsUrlSchema,
  label: z.string().trim().max(255).nullable().optional(),
});
export type CreateBugEvidenceLinkInput = z.infer<typeof CreateBugEvidenceLinkSchema>;

export const BugSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  featureTaskId: z.string().uuid(),
  /** Null only while `needs_triage`/`rejected`, or for `production`/`user_ticket` Bugs. */
  requirementId: z.string().uuid().nullable(),
  testResultId: z.string().uuid().nullable().optional(),
  environment: BugEnvironmentSchema.default('staging'),
  /** Null only while `needs_triage`/`rejected`. */
  assigneeId: z.string().uuid().nullable(),
  title: NonBlankTextSchema.max(255),
  severity: BugSeveritySchema,
  status: BugStatusSchema,
  source: BugSourceSchema.default('qa_test'),
  /** QA-012: `null` only for `dev_finding` Bugs before triage and Bugs created before KD-P1. */
  scope: BugScopeSchema.nullable().default(null),
  /** QA-KPI-DATA KD-P2: follow-up data for `production` / `user_ticket` Bugs (null otherwise). */
  escapeCause: BugEscapeCauseSchema.nullable().default(null),
  escapeCauseNote: z.string().nullable().default(null),
  followUpTestCaseId: z.string().uuid().nullable().default(null),
  affectedUserCount: z.number().int().min(0).nullable().default(null),
  /** Approved, not cancelled release decision on the same Feature (production Bugs only). */
  releaseId: z.string().uuid().nullable().default(null),
  /** QA-KPI-DATA KD-P3 (RELEASE-005): product-level Release (production Bugs only). */
  productReleaseId: z.string().uuid().nullable().default(null),
  triageOutcome: BugTriageOutcomeSchema.nullable().default(null),
  duplicateOfBugId: z.string().uuid().nullable().default(null),
  triageNote: z.string().nullable().default(null),
  triagedBy: z.string().uuid().nullable().default(null),
  triagedAt: z.string().datetime().nullable().default(null),
  reproductionDetails: NonBlankTextSchema.max(20000),
  resolutionNotes: z.string().nullable(),
  createdBy: z.string().uuid(),
  resolvedAt: z.string().datetime().nullable(),
  verifiedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Bug = z.infer<typeof BugSchema>;

export const BugWithContextSchema = BugSchema.extend({
  featureTask: z.object({
    id: z.string().uuid(),
    title: NonBlankTextSchema.max(255),
  }),
  requirement: z
    .object({
      id: z.string().uuid(),
      code: NonBlankTextSchema.max(100),
      title: NonBlankTextSchema.max(255),
    })
    .nullable(),
  assignee: z
    .object({
      id: z.string().uuid(),
      name: NonBlankTextSchema.max(255),
      email: z.string().email(),
    })
    .nullable(),
  originatingTestResult: z
    .object({
      id: z.string().uuid(),
      status: TestResultStatusSchema,
      actualResult: z.string().nullable(),
      executedAt: z.string().datetime(),
      evidence: z.array(TestResultEvidenceSchema).default([]),
      evidenceLinks: z.array(TestResultEvidenceLinkSchema).default([]),
      testRun: z.object({
        id: z.string().uuid(),
        testCaseId: z.string().uuid(),
        build: NonBlankTextSchema.max(100),
        environment: NonBlankTextSchema.max(100),
        /** QA subtask of the originating Run; its assignee is the only QA who may retest. */
        qaSubtaskId: z.string().uuid().nullable().optional(),
        qaAssigneeId: z.string().uuid().nullable().optional(),
      }),
    })
    .nullable()
    .optional(),
  originatingTestCase: z
    .object({
      availability: z.enum(['available', 'unavailable']),
      versionId: z.string().uuid().nullable(),
      revision: z.number().int().positive().nullable(),
      title: z.string().nullable(),
      preconditions: z.string().nullable(),
      steps: z.array(z.string()).default([]),
      expectedResult: z.string().nullable(),
      testData: z.string().nullable(),
      requirementIds: z.array(z.string().uuid()).default([]),
      acceptanceCriteria: z
        .array(
          z.object({
            id: z.string().uuid(),
            requirementId: z.string().uuid(),
            sequence: z.number().int().positive(),
            text: NonBlankTextSchema,
            status: z.enum(['active', 'deprecated']),
            mappingStatus: z.enum(['mapped', 'excluded']),
            exclusionReason: z.string().nullable(),
          }),
        )
        .default([]),
    })
    .nullable()
    .optional(),
  bugEvidenceLinks: z.array(BugEvidenceLinkSchema).default([]),
  /**
   * USER-TICKETS TK-P2 (AC-3.2): user tickets linked to this Bug, without reporter data (name,
   * contact, customer ID), so Developers and PO may read it.
   */
  tickets: z
    .object({
      count: z.number().int().min(0),
      items: z.array(
        z.object({
          number: z.number().int().positive(),
          title: z.string(),
          description: z.string(),
          channel: TicketChannelSchema,
        }),
      ),
    })
    .optional(),
});
export type BugWithContext = z.infer<typeof BugWithContextSchema>;

/**
 * Owner/Admin/QA send `requirementId` and `assigneeId` (Requirement optional for `production`).
 * A Developer may only send `source = 'dev_finding'`; the server stores it as `needs_triage`,
 * Requirement and assignee may be left out, and `severity` is the reporter's estimate.
 */
export const CreateBugSchema = z.object({
  workspaceId: z.string().uuid(),
  featureTaskId: z.string().uuid(),
  requirementId: z.string().uuid().nullable().optional(),
  testResultId: z.string().uuid().nullable().optional(),
  environment: BugEnvironmentSchema.optional().default('staging'),
  assigneeId: z.string().uuid().nullable().optional(),
  title: NonBlankTextSchema.max(255),
  severity: BugSeveritySchema.default('high'),
  reproductionDetails: NonBlankTextSchema.max(20000),
  source: BugSourceSchema.optional(),
  /** QA-012: required unless `source = dev_finding` (decided at triage). */
  scope: BugScopeSchema.optional(),
  releaseId: z.string().uuid().nullable().optional(),
  /** QA-KPI-DATA KD-P3: optional for `production` Bugs (auto-linked if Feature is in 1 released Release). */
  productReleaseId: z.string().uuid().nullable().optional(),
});
export type CreateBugInput = z.infer<typeof CreateBugSchema>;

export const UpdateBugSchema = z
  .object({
    workspaceId: z.string().uuid(),
    bugId: z.string().uuid(),
    assigneeId: z.string().uuid().optional(),
    title: NonBlankTextSchema.max(255).optional(),
    severity: BugSeveritySchema.optional(),
    scope: BugScopeSchema.optional(),
    environment: BugEnvironmentSchema.optional(),
    reproductionDetails: NonBlankTextSchema.max(20000).optional(),
    status: BugStatusSchema.optional(),
    resolutionNotes: z.string().trim().max(20000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).some((key) => !['workspaceId', 'bugId'].includes(key)), {
    message: 'At least one Bug field must be provided.',
  });
export type UpdateBugInput = z.infer<typeof UpdateBugSchema>;

/** List filter: a stored scope, or `unset` for Bugs whose scope is not decided yet (AC-2.3). */
export const BugScopeFilterSchema = z.enum(['in_scope', 'out_of_scope', 'unset']);
export type BugScopeFilter = z.infer<typeof BugScopeFilterSchema>;

export const ListBugsQuerySchema = z.object({
  featureTaskId: z.string().uuid().optional(),
  requirementId: z.string().uuid().optional(),
  testResultId: z.string().uuid().optional(),
  assigneeId: z.string().uuid().optional(),
  status: BugStatusSchema.optional(),
  environment: BugEnvironmentSchema.optional(),
  source: BugSourceSchema.optional(),
  severity: BugSeveritySchema.optional(),
  scope: BugScopeFilterSchema.optional(),
  queue: z.enum(['assigned_work', 'retest']).optional(),
});
export type ListBugsQuery = z.infer<typeof ListBugsQuerySchema>;

/** Bug Hub (`GET /v1/me/bugs`, BUG-SOURCES BI-P3): Bugs across the caller's Workspaces. */
export const ListMyBugsQuerySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  featureTaskId: z.string().uuid().optional(),
  status: BugStatusSchema.optional(),
  source: BugSourceSchema.optional(),
  severity: BugSeveritySchema.optional(),
  scope: BugScopeFilterSchema.optional(),
  environment: BugEnvironmentSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});
export type ListMyBugsQuery = z.infer<typeof ListMyBugsQuerySchema>;

export const BugHubItemSchema = BugWithContextSchema.extend({
  workspace: z.object({ id: z.string().uuid(), name: z.string() }),
});
export type BugHubItem = z.infer<typeof BugHubItemSchema>;

export const MyBugsResponseSchema = z.object({
  bugs: z.array(BugHubItemSchema),
  /** Counts over the caller's readable Bugs and the non-status filters, for the tabs. */
  counts: z.object({ needsTriage: z.number().int().min(0), all: z.number().int().min(0) }),
  /** Workspaces where the caller may triage (QA/Owner/Admin). */
  triageWorkspaceIds: z.array(z.string().uuid()),
});
export type MyBugsResponse = z.infer<typeof MyBugsResponseSchema>;

export const BugActivityActionSchema = z.enum([
  'bug_created',
  'bug_assigned',
  'bug_updated',
  'bug_work_started',
  'bug_resolved',
  'bug_reopened',
  'bug_verified',
  'bug_triaged',
]);
export type BugActivityAction = z.infer<typeof BugActivityActionSchema>;

export const BugActivitySchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  actorId: z.string().uuid(),
  action: BugActivityActionSchema,
  fromStatus: BugStatusSchema.nullable(),
  toStatus: BugStatusSchema.nullable(),
  metadata: z.record(z.unknown()).nullable(),
  createdAt: z.string().datetime(),
});
export type BugActivity = z.infer<typeof BugActivitySchema>;
