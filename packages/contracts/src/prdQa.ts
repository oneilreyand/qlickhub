import { z } from 'zod';

/**
 * QA-KPI-DATA KD-P2 (`AC-5.1`–`AC-5.3`, `ADR-054`, `AI-021`):
 * Tracks server-recorded PRD receipt and review milestones by QA on a Feature,
 * with reason-audited corrections restricted to Owner/Admin (never exposed via MCP).
 */
export const PrdQaActorSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});
export type PrdQaActor = z.infer<typeof PrdQaActorSchema>;

export const FeaturePrdQaMilestoneSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  featureTaskId: z.string().uuid(),
  receivedAt: z.string().datetime(),
  receivedBy: PrdQaActorSchema,
  reviewedAt: z.string().datetime().nullable(),
  reviewedBy: PrdQaActorSchema.nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type FeaturePrdQaMilestone = z.infer<typeof FeaturePrdQaMilestoneSchema>;

export const FeaturePrdQaMilestoneResponseSchema = z.object({
  milestone: FeaturePrdQaMilestoneSchema.nullable(),
});
export type FeaturePrdQaMilestoneResponse = z.infer<typeof FeaturePrdQaMilestoneResponseSchema>;

export const PrdQaCorrectionFieldSchema = z.enum(['received_at', 'reviewed_at']);
export type PrdQaCorrectionField = z.infer<typeof PrdQaCorrectionFieldSchema>;

export const CorrectFeaturePrdQaMilestoneSchema = z
  .object({
    field: PrdQaCorrectionFieldSchema,
    value: z.string().datetime({ message: 'value must be a valid ISO-8601 datetime.' }),
    reason: z.string().trim().min(1, 'Alasan koreksi wajib diisi.').max(2000),
  })
  .strict();
export type CorrectFeaturePrdQaMilestoneInput = z.infer<typeof CorrectFeaturePrdQaMilestoneSchema>;
