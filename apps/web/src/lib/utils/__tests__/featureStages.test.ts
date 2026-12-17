import { describe, expect, it } from 'vitest';
import {
  briefStatusNote,
  isReleaseRelevantStage,
  resolveFeatureStepperState,
  stageViewForPlanningStage,
  firstTabForStage,
  isFeatureStageParam,
  stageForTab,
} from '../featureStages';

describe('featureStages', () => {
  it('memetakan 8 tab lama ke tahap atau baris atas (AC-2.2)', () => {
    expect(stageForTab('discussion')).toBe('plan');
    expect(stageForTab('prd-summary')).toBe('prd');
    expect(stageForTab('task-summary')).toBe('task');
    expect(stageForTab('brief')).toBe('prd');
    expect(stageForTab('prd')).toBe('prd');
    expect(stageForTab('overview')).toBe('task');
    expect(stageForTab('subtasks')).toBe('task');
    // Aktivitas, Bug, dan Jejak Delivery dibuka dari baris atas, bukan dari tahap.
    expect(stageForTab('activity')).toBeNull();
    expect(stageForTab('bugs')).toBeNull();
    expect(stageForTab('trace')).toBeNull();
  });

  it('membuka tab pertama tiap tahap', () => {
    expect(firstTabForStage('plan')).toBe('discussion');
    expect(firstTabForStage('prd')).toBe('prd-summary');
    expect(firstTabForStage('task')).toBe('task-summary');
  });

  it('maps backend stage to a view without reconstructing stage from browser data', () => {
    expect(stageViewForPlanningStage('plan')).toBe('plan');
    expect(stageViewForPlanningStage('prd')).toBe('prd');
    expect(stageViewForPlanningStage('task')).toBe('task');
    expect(stageViewForPlanningStage('applied')).toBe('task');
    expect(stageViewForPlanningStage(undefined)).toBeNull();
  });

  it('hanya menerima plan, prd, dan task di URL', () => {
    expect(isFeatureStageParam('plan')).toBe(true);
    expect(isFeatureStageParam('apply')).toBe(false);
    expect(isFeatureStageParam(null)).toBe(false);
  });
});

describe('UXP-6 stage signals', () => {
  it('shows release readiness only from the Task stage on (F9)', () => {
    expect(isReleaseRelevantStage({ featureStage: 'plan' })).toBe(false);
    expect(isReleaseRelevantStage({ featureStage: 'prd' })).toBe(false);
    expect(isReleaseRelevantStage({ featureStage: 'task' })).toBe(true);
    expect(isReleaseRelevantStage({ featureStage: 'applied' })).toBe(true);
    expect(isReleaseRelevantStage({ featureStage: null })).toBe(true);
  });

  it('notes a Brief that is not approved yet (F8)', () => {
    expect(briefStatusNote('draft')).toBe('Brief masih Draft');
    expect(briefStatusNote('in_review')).toBe('Brief menunggu persetujuan');
    expect(briefStatusNote('approved')).toBeNull();
    expect(briefStatusNote(undefined)).toBeNull();
  });
});

describe('resolveFeatureStepperState', () => {
  const completeAll = {
    plan: { complete: true },
    prd: { complete: true },
    tasks: { complete: true },
  };

  it('mengunci tahap berikutnya dan menandai tahap berjalan pada Feature Spec', () => {
    expect(
      resolveFeatureStepperState({
        taskFeatureStage: 'plan',
        taskFeatureStageSource: 'spec',
        featureSpec: { status: 'plan', completeness: { plan: { complete: false } } },
      }),
    ).toEqual({
      currentStage: 'plan',
      currentStageInProgress: true,
      disabledStages: ['prd', 'task', 'apply'],
      pendingStages: [],
      applied: false,
      hasSpec: true,
    });

    expect(
      resolveFeatureStepperState({
        taskFeatureStage: 'prd',
        taskFeatureStageSource: 'spec',
        featureSpec: {
          status: 'prd',
          completeness: { plan: { complete: true }, prd: { complete: false } },
        },
      }),
    ).toEqual({
      currentStage: 'prd',
      currentStageInProgress: true,
      disabledStages: ['task', 'apply'],
      pendingStages: [],
      applied: false,
      hasSpec: true,
    });
  });

  it('menahan Apply saat tahap Task belum lengkap dan membukanya hanya ketika applyReady', () => {
    const notReady = resolveFeatureStepperState({
      taskFeatureStage: 'task',
      taskFeatureStageSource: 'spec',
      featureSpec: {
        status: 'task',
        completeness: {
          plan: { complete: true },
          prd: { complete: true },
          tasks: { complete: false },
        },
      },
    });
    expect(notReady.disabledStages).toEqual(['apply']);
    expect(notReady.currentStageInProgress).toBe(true);

    const ready = resolveFeatureStepperState({
      taskFeatureStage: 'task',
      taskFeatureStageSource: 'spec',
      featureSpec: { status: 'task', completeness: completeAll },
    });
    expect(ready.disabledStages).toEqual([]);
    expect(ready.pendingStages).toEqual([]);
  });

  it('menandai Plan/PRD pending jika diedit kembali menjadi belum lengkap pada tahap Task', () => {
    const state = resolveFeatureStepperState({
      taskFeatureStage: 'task',
      taskFeatureStageSource: 'spec',
      featureSpec: {
        status: 'task',
        completeness: {
          plan: { complete: false },
          prd: { complete: false },
          tasks: { complete: true },
        },
      },
    });
    expect(state.pendingStages).toEqual(['plan', 'prd']);
    expect(state.disabledStages).toEqual(['apply']);
  });

  it('menonaktifkan Apply setelah applied dan menahan centang PRD + Apply saat Brief masih Draft', () => {
    const appliedApproved = resolveFeatureStepperState({
      taskFeatureStage: 'applied',
      taskFeatureStageSource: 'spec',
      featureSpec: { status: 'applied', completeness: completeAll },
      briefPending: false,
    });
    expect(appliedApproved).toEqual({
      currentStage: 'task',
      currentStageInProgress: false,
      disabledStages: ['apply'],
      pendingStages: [],
      applied: true,
      hasSpec: true,
    });

    const appliedDraftBrief = resolveFeatureStepperState({
      taskFeatureStage: 'applied',
      taskFeatureStageSource: 'spec',
      featureSpec: { status: 'applied', completeness: completeAll },
      briefPending: true,
    });
    expect(appliedDraftBrief.pendingStages).toEqual(['prd', 'apply']);
    expect(appliedDraftBrief.disabledStages).toEqual(['apply']);
  });

  it('tetap mengunci tahap berikutnya saat Feature Spec masih loading dari taskFeatureStageSource=spec', () => {
    const loading = resolveFeatureStepperState({
      taskFeatureStage: 'plan',
      taskFeatureStageSource: 'spec',
      featureSpec: null,
    });
    expect(loading.currentStage).toBe('plan');
    expect(loading.currentStageInProgress).toBe(true);
    expect(loading.disabledStages).toEqual(['prd', 'task', 'apply']);
    expect(loading.hasSpec).toBe(true);
  });

  it('tidak menandai tahap aktif Feature legacy sebagai selesai sebelum task berstatus done', () => {
    const legacyPlan = resolveFeatureStepperState({
      taskFeatureStage: 'plan',
      taskFeatureStageSource: 'legacy',
      taskStatus: 'todo',
      featureSpec: null,
    });
    expect(legacyPlan.currentStageInProgress).toBe(true);
    expect(legacyPlan.disabledStages).toEqual(['apply']);

    const legacyDone = resolveFeatureStepperState({
      taskFeatureStage: 'task',
      taskFeatureStageSource: 'legacy',
      taskStatus: 'done',
      featureSpec: null,
    });
    expect(legacyDone.currentStageInProgress).toBe(false);
  });
});
