import { z } from 'zod';
import {
  TaskPrioritySchema,
  DeliveryAreaSchema,
  TaskEffortSchema,
  getTaskScheduleValidationIssue,
} from './task.js';

/*
 * Reviewed draft shape written by the shared draft writer (`aiTaskDraftPersistence`), used by
 * Feature Spec Apply. The legacy AI Task Generator endpoints and their request/response schemas
 * were removed (LEGACY-AI-GENERATOR-REMOVAL); the Plan stage AI lives in `featureSpec.ts`.
 */

/**
 * Draft Requirement with its Acceptance Criteria.
 */
export const GeneratedRequirementDraftSchema = z.object({
  title: z.string().trim().min(1, 'Judul requirement wajib diisi').max(255),
  description: z.string().optional().default(''),
  acceptanceCriteria: z
    .array(z.string().trim().min(1, 'Kriteria penerimaan tidak boleh kosong'))
    .min(1, 'Minimal 1 kriteria penerimaan (AC) wajib diisi'),
});

export type GeneratedRequirementDraft = z.infer<typeof GeneratedRequirementDraftSchema>;

/**
 * Draft Subtask.
 */
export const GeneratedSubtaskDraftSchema = z.object({
  title: z.string().trim().min(1, 'Judul subtask wajib diisi').max(200),
  description: z.string().optional().default(''),
  deliveryArea: DeliveryAreaSchema,
  effort: TaskEffortSchema.nullable().optional(),
  priority: TaskPrioritySchema.default('medium'),
  enabled: z.boolean().default(true),
});

export type GeneratedSubtaskDraft = z.infer<typeof GeneratedSubtaskDraftSchema>;

/**
 * Reviewed draft applied into persistent storage by the shared draft writer.
 */
export const ApplyTaskDraftInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    folderId: z.string().uuid().nullable().optional(),
    task: z.object({
      title: z.string().trim().min(1, 'Judul task wajib diisi').max(200),
      description: z.string().optional().default(''),
      priority: TaskPrioritySchema.default('medium'),
      startDate: z.string().nullable().optional(),
      dueDate: z.string().nullable().optional(),
    }),
    productBrief: z
      .object({
        context: z.string().default(''),
        inScope: z.array(z.string().trim()).default([]),
        outScope: z.array(z.string().trim()).default([]),
      })
      .default({ context: '', inScope: [], outScope: [] }),
    requirements: z
      .array(GeneratedRequirementDraftSchema)
      .min(1, 'Minimal 1 Requirement wajib disertakan'),
    subtasks: z.array(GeneratedSubtaskDraftSchema).min(1, 'Minimal 1 Subtask wajib disertakan'),
  })
  .superRefine((data, ctx) => {
    const issue = getTaskScheduleValidationIssue(data.task.startDate, data.task.dueDate);
    if (issue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: issue.message,
        path: ['task', issue.field],
      });
    }

    const enabledSubtasks = (data.subtasks || []).filter((s) => s.enabled !== false);
    if (enabledSubtasks.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Minimal 1 Subtask harus aktif dan dipilih untuk dikerjakan tim',
        path: ['subtasks'],
      });
    }

    const hasEmptyAc = (data.requirements || []).some(
      (r) => !r.acceptanceCriteria || r.acceptanceCriteria.length === 0,
    );
    if (hasEmptyAc) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Setiap Requirement wajib memiliki minimal 1 kriteria penerimaan (AC)',
        path: ['requirements'],
      });
    }
  });

export type ApplyTaskDraftInput = z.infer<typeof ApplyTaskDraftInputSchema>;
