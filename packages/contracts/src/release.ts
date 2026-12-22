import { z } from 'zod';
import { BugScopeSchema, BugSeveritySchema, BugStatusSchema } from './bug.js';
import { IsoDateSchema } from './workCalendar.js';

/**
 * QA-KPI-DATA KD-P3 (ADR-054, RELEASE-005, AI-021):
 * Product-level Releases per Workspace grouping multiple approved Features with QA coordinator
 * Go/No-Go, PO approval, actual release timestamp, and server-computed Q3 gate (`gateOk`).
 * `gateOk` and `daysSinceRelease` are never accepted as input anywhere.
 */

export const ReleaseEnvironmentSchema = z.enum(['staging', 'production']);
export type ReleaseEnvironment = z.infer<typeof ReleaseEnvironmentSchema>;

export const ReleaseQaDecisionSchema = z.enum(['go', 'no_go']);
export type ReleaseQaDecision = z.infer<typeof ReleaseQaDecisionSchema>;

export const ReleaseStatusSchema = z.enum(['draft', 'decided', 'released', 'cancelled']);
export type ReleaseStatus = z.infer<typeof ReleaseStatusSchema>;

export const RELEASE_STATUS_LABELS: Record<ReleaseStatus, string> = {
  draft: 'Draft',
  decided: 'Diputuskan',
  released: 'Sudah rilis',
  cancelled: 'Dibatalkan',
};

export const RELEASE_QA_DECISION_LABELS: Record<ReleaseQaDecision, string> = {
  go: 'Go',
  no_go: 'No-Go',
};

export const RELEASE_ENVIRONMENT_LABELS: Record<ReleaseEnvironment, string> = {
  staging: 'Staging',
  production: 'Production',
};

export const ReleaseUserSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});
export type ReleaseUserSummary = z.infer<typeof ReleaseUserSummarySchema>;

export const CreateReleaseSchema = z
  .object({
    version: z.string().trim().min(1, 'Versi Rilis wajib diisi.').max(80),
    environment: ReleaseEnvironmentSchema,
    plannedReleaseDate: IsoDateSchema,
    qaCoordinatorId: z.string().uuid('Pilih koordinator QA yang valid.'),
  })
  .strict();
export type CreateReleaseInput = z.infer<typeof CreateReleaseSchema>;

export const UpdateReleaseSchema = z
  .object({
    version: z.string().trim().min(1).max(80).optional(),
    environment: ReleaseEnvironmentSchema.optional(),
    plannedReleaseDate: IsoDateSchema.optional(),
    qaCoordinatorId: z.string().uuid().optional(),
    status: z.literal('cancelled').optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu field Rilis harus diubah.',
  });
export type UpdateReleaseInput = z.infer<typeof UpdateReleaseSchema>;

export const AddReleaseFeatureSchema = z
  .object({
    featureTaskId: z.string().uuid('Pilih Feature yang valid.'),
  })
  .strict();
export type AddReleaseFeatureInput = z.infer<typeof AddReleaseFeatureSchema>;

export const RecordReleaseQaDecisionSchema = z
  .object({
    decision: ReleaseQaDecisionSchema,
    note: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.decision === 'no_go' && !value.note?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['note'],
        message: 'Catatan wajib diisi untuk keputusan No-Go.',
      });
    }
  });
export type RecordReleaseQaDecisionInput = z.infer<typeof RecordReleaseQaDecisionSchema>;

export const RecordReleaseReleasedSchema = z
  .object({
    releasedAt: z.string().datetime().optional(),
  })
  .strict();
export type RecordReleaseReleasedInput = z.infer<typeof RecordReleaseReleasedSchema>;

export const ListReleasesQuerySchema = z
  .object({
    status: ReleaseStatusSchema.optional(),
    environment: ReleaseEnvironmentSchema.optional(),
  })
  .strict();
export type ListReleasesQuery = z.infer<typeof ListReleasesQuerySchema>;

export const ReleaseSummarySchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  version: z.string(),
  environment: ReleaseEnvironmentSchema,
  plannedReleaseDate: IsoDateSchema,
  releasedAt: z.string().datetime().nullable(),
  qaCoordinator: ReleaseUserSummarySchema,
  qaDecision: ReleaseQaDecisionSchema.nullable(),
  qaDecisionNote: z.string().nullable(),
  qaDecidedAt: z.string().datetime().nullable(),
  poApprovedBy: ReleaseUserSummarySchema.nullable(),
  poApprovedAt: z.string().datetime().nullable(),
  status: ReleaseStatusSchema,
  createdBy: z.string().uuid(),
  /** Computed server-side only (AC-6.5, D-P3-1); never accepted as input. */
  gateOk: z.boolean().nullable(),
  featureCount: z.number().int().min(0),
  productionBugCount: z.number().int().min(0),
  pendingFollowUpCount: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ReleaseSummary = z.infer<typeof ReleaseSummarySchema>;

export const ReleaseFeatureItemSchema = z.object({
  featureTaskId: z.string().uuid(),
  title: z.string(),
  status: z.string(),
  approvedDecisionAt: z.string().datetime().nullable(),
  readinessPassed: z.boolean().nullable(),
  productionBugCount: z.number().int().min(0),
  addedAt: z.string().datetime(),
});
export type ReleaseFeatureItem = z.infer<typeof ReleaseFeatureItemSchema>;

export const ReleaseProductionBugSchema = z.object({
  id: z.string().uuid(),
  featureTaskId: z.string().uuid(),
  featureTitle: z.string(),
  title: z.string(),
  severity: BugSeveritySchema,
  scope: BugScopeSchema.nullable(),
  status: BugStatusSchema,
  escapeCause: z.string().nullable(),
  followUpTestCaseId: z.string().uuid().nullable(),
  affectedUserCount: z.number().int().min(0).nullable(),
  needsFollowUp: z.boolean(),
  createdAt: z.string().datetime(),
  /** Computed from `bug.createdAt - release.releasedAt` in whole days (rounded down). */
  daysSinceRelease: z.number().int().nullable(),
});
export type ReleaseProductionBug = z.infer<typeof ReleaseProductionBugSchema>;

export const ReleaseDetailSchema = ReleaseSummarySchema.extend({
  features: z.array(ReleaseFeatureItemSchema),
  productionBugs: z.array(ReleaseProductionBugSchema),
  controls: z.object({
    pendingFollowUpCount: z.number().int().min(0),
    fixedNotVerifiedCount: z.number().int().min(0),
  }),
});
export type ReleaseDetail = z.infer<typeof ReleaseDetailSchema>;

export const ListReleasesResponseSchema = z.object({
  releases: z.array(ReleaseSummarySchema),
});
export type ListReleasesResponse = z.infer<typeof ListReleasesResponseSchema>;

export const ReleaseDetailResponseSchema = z.object({
  release: ReleaseDetailSchema,
});
export type ReleaseDetailResponse = z.infer<typeof ReleaseDetailResponseSchema>;

/**
 * Server-derived Q3 gate (`AC-6.5`, `D-P3-1`):
 * - `null` when the Release has not actually shipped yet (`releasedAt == null`).
 * - `true` only when `qaDecision === 'go'`, `qaDecidedAt` exists, and `qaDecidedAt <= releasedAt`.
 * - `false` otherwise (missing Go/No-Go, `no_go`, or decision recorded after actual release).
 */
export function computeReleaseGateOk(input: {
  releasedAt: Date | string | null | undefined;
  qaDecision: ReleaseQaDecision | null | undefined;
  qaDecidedAt: Date | string | null | undefined;
}): boolean | null {
  if (!input.releasedAt) return null;
  if (input.qaDecision !== 'go' || !input.qaDecidedAt) return false;
  const releasedMs =
    input.releasedAt instanceof Date ? input.releasedAt.getTime() : Date.parse(input.releasedAt);
  const decidedMs =
    input.qaDecidedAt instanceof Date ? input.qaDecidedAt.getTime() : Date.parse(input.qaDecidedAt);
  if (Number.isNaN(releasedMs) || Number.isNaN(decidedMs)) return false;
  return decidedMs <= releasedMs;
}
