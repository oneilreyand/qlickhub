import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  canonicalPublishPayloadString,
  evaluateGroomedFeatureDraft,
  McpGroomedFeaturePreviewInputSchema,
  McpGroomedFeaturePreviewResultSchema,
  McpPublishFeatureInputSchema,
} from './mcpGrooming.js';

const workspaceId = '00000000-0000-4000-8000-000000000001';
const assigneeId = '00000000-0000-4000-8000-000000000002';

const validDraft = {
  plan: {
    title: 'Checkout satu halaman',
    idea: 'Ringkas proses checkout',
    problem: 'User berhenti di form alamat.',
    targetUsers: 'Semua pembeli.',
    goal: 'Satu halaman checkout selesai.',
    successMeasure: 'Konversi naik 8%.',
    targetPlatform: 'web' as const,
    priority: 'high' as const,
    startDate: '2026-12-01',
    dueDate: '2026-12-15',
  },
  prd: {
    brief: { inScope: 'Alamat & ongkir', outScope: 'Dompet digital baru' },
    requirements: [
      {
        key: 'R1',
        title: 'Pilih kurir',
        description: 'Hitung ongkir otomatis.',
        acceptanceCriteria: [
          { given: 'alamat valid', when: 'kurir dipilih', then: 'tarif tampil' },
        ],
      },
    ],
  },
  tasks: {
    subtasks: [
      {
        key: 'S1',
        title: 'Endpoint ongkir',
        description: 'Buat kalkulator tarif.',
        deliveryArea: 'backend' as const,
        priority: 'high' as const,
        startDate: '2026-12-02',
        dueDate: '2026-12-06',
        requirementKeys: ['R1'],
        assignmentMode: 'assigned' as const,
        assigneeId,
      },
    ],
  },
};

describe('MCP P2 grooming preview contracts (AC-2.1)', () => {
  test('valid complete grooming draft produces zero missing fields or validation errors', () => {
    const parsedInput = McpGroomedFeaturePreviewInputSchema.parse({
      workspaceId,
      ...validDraft,
    });
    const evaluated = evaluateGroomedFeatureDraft(parsedInput);

    assert.deepEqual(evaluated.missingFields, []);
    assert.deepEqual(evaluated.validationErrors, []);
    assert.deepEqual(evaluated.counts, {
      requirementCount: 1,
      acceptanceCriteriaCount: 1,
      subtaskCount: 1,
      assignedSubtaskCount: 1,
      openSubtaskCount: 0,
    });
    assert.deepEqual(evaluated.validPlanSchedule, {
      startDate: '2026-12-01',
      dueDate: '2026-12-15',
    });
  });

  test('incomplete draft returns exact missing field paths across Plan, PRD, and Tasks', () => {
    const evaluated = evaluateGroomedFeatureDraft({
      plan: { title: 'Draft awal' },
      prd: { brief: { inScope: 'Ada' }, requirements: [] },
      tasks: { subtasks: [] },
    });

    assert.ok(evaluated.missingFields.includes('plan.problem'));
    assert.ok(evaluated.missingFields.includes('plan.startDate'));
    assert.ok(evaluated.missingFields.includes('prd.brief.outScope'));
    assert.ok(evaluated.missingFields.includes('prd.requirements'));
    assert.ok(evaluated.missingFields.includes('tasks.subtasks'));
    assert.equal(evaluated.completeness.plan.complete, false);
    assert.equal(evaluated.completeness.prd.complete, false);
    assert.equal(evaluated.completeness.tasks.complete, false);
  });

  test('catches duplicate keys, open subtask with assigneeId, invalid calendar dates, and out-of-range schedule', () => {
    const evaluated = evaluateGroomedFeatureDraft({
      plan: {
        ...validDraft.plan,
        startDate: '2026-12-05',
        dueDate: '2026-12-10',
      },
      prd: {
        ...validDraft.prd,
        requirements: [
          validDraft.prd.requirements[0],
          { ...validDraft.prd.requirements[0], title: 'Duplikat' },
        ],
      },
      tasks: {
        subtasks: [
          {
            ...validDraft.tasks.subtasks[0],
            startDate: '2026-12-01',
            dueDate: '2026-12-09',
          },
          {
            ...validDraft.tasks.subtasks[0],
            startDate: '2026-02-30',
            dueDate: '2026-12-09',
            assignmentMode: 'open',
            assigneeId,
          },
        ],
      },
    });

    const paths = evaluated.validationErrors.map((issue) => issue.path);
    assert.ok(paths.includes('prd.requirements[1].key'));
    assert.ok(paths.includes('tasks.subtasks[1].key'));
    assert.ok(paths.includes('tasks.subtasks[0].dueDate'));
    assert.ok(paths.includes('tasks.subtasks[1].startDate'));
    assert.ok(paths.includes('tasks.subtasks[1].assigneeId'));
  });

  test('response schema validates readOnly result structure', () => {
    const evaluated = evaluateGroomedFeatureDraft(validDraft);
    const result = McpGroomedFeaturePreviewResultSchema.parse({
      readOnly: true,
      valid: true,
      readyToPublish: true,
      missingFields: evaluated.missingFields,
      validationErrors: evaluated.validationErrors,
      completeness: evaluated.completeness,
      summary: {
        workspaceId,
        workspaceName: 'Product Hub',
        workspaceArchived: false,
        folder: null,
        title: evaluated.plan.title ?? null,
        startDate: evaluated.validPlanSchedule?.startDate ?? null,
        dueDate: evaluated.validPlanSchedule?.dueDate ?? null,
        ...evaluated.counts,
      },
      assignmentConflicts: [],
    });

    assert.equal(result.readOnly, true);
    assert.equal(result.readyToPublish, true);
  });

  test('P3 publish input enforces trimmed non-empty idempotencyKey and deterministic canonical payload ordering', () => {
    const parsed = McpPublishFeatureInputSchema.parse({
      workspaceId,
      idempotencyKey: '  pub-key-1  ',
      ...validDraft,
    });
    assert.equal(parsed.idempotencyKey, 'pub-key-1');
    assert.throws(() =>
      McpPublishFeatureInputSchema.parse({
        workspaceId,
        idempotencyKey: '   ',
        ...validDraft,
      }),
    );

    const a = canonicalPublishPayloadString({
      workspaceId,
      folderId: null,
      plan: { title: 'A', idea: 'B' },
      prd: validDraft.prd,
      tasks: validDraft.tasks,
    });
    const b = canonicalPublishPayloadString({
      workspaceId,
      plan: { idea: 'B', title: 'A' },
      prd: validDraft.prd,
      tasks: validDraft.tasks,
    });
    assert.equal(a, b);
  });
});
