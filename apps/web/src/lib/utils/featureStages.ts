/**
 * Pemetaan 8 tab detail Task lama ke tahap Plan → PRD → Task → Apply (ADR-035).
 * Tab tetap menjadi sumber state di TaskDetailDrawer; tahap hanyalah cara
 * mengelompokkan dan menampilkannya di halaman detail Feature.
 */
export type FeatureStage = 'plan' | 'prd' | 'task' | 'apply';
export type FeatureStageParam = Exclude<FeatureStage, 'apply'>;

export const FEATURE_STAGE_LABELS: Record<FeatureStage, string> = {
  plan: 'Plan',
  prd: 'PRD',
  task: 'Task',
  apply: 'Apply',
};

/**
 * Tab di dalam tiap tahap. Tab pertama adalah ringkasan (`prd-summary`, `task-summary`);
 * sisanya adalah editor lama yang dibuka dari tombol Edit/Kelola di ringkasan.
 */
export const FEATURE_STAGE_TABS: Record<FeatureStageParam, string[]> = {
  plan: ['discussion'],
  prd: ['prd-summary', 'brief', 'prd'],
  task: ['task-summary', 'overview', 'subtasks'],
};

/** Ringkasan tempat editor kembali. */
export const FEATURE_SUMMARY_TAB: Record<FeatureStageParam, string> = {
  plan: 'discussion',
  prd: 'prd-summary',
  task: 'task-summary',
};

/** Tab yang dibuka dari baris atas, bukan dari tahap. */
export const FEATURE_HEADER_TABS = ['activity', 'bugs', 'trace'] as const;

export function isFeatureStageParam(value: string | null | undefined): value is FeatureStageParam {
  return value === 'plan' || value === 'prd' || value === 'task';
}

export function stageForTab(tabId: string): FeatureStageParam | null {
  for (const stage of Object.keys(FEATURE_STAGE_TABS) as FeatureStageParam[]) {
    if (FEATURE_STAGE_TABS[stage].includes(tabId)) return stage;
  }
  return null;
}

export function firstTabForStage(stage: FeatureStageParam): string {
  return FEATURE_STAGE_TABS[stage][0];
}

/** Presentation-only mapping: applied delivery opens the Task view. Missing metadata stays unknown. */
export function stageViewForPlanningStage(
  stage: 'plan' | 'prd' | 'task' | 'applied' | null | undefined,
): FeatureStageParam | null {
  if (!stage) return null;
  return stage === 'applied' ? 'task' : stage;
}

/**
 * UXP-6 (F9): sinyal kesiapan rilis hanya relevan setelah Feature masuk tahap Task. Feature lama
 * tanpa tahap tetap menampilkannya (perilaku sebelumnya).
 */
export function isReleaseRelevantStage(task: {
  parentTaskId?: string | null;
  featureStage?: string | null;
}): boolean {
  return task.featureStage !== 'plan' && task.featureStage !== 'prd';
}

/**
 * UXP-6 (F8): catatan status Brief untuk ringkasan stepper, agar tahap PRD/Apply yang tampak
 * selesai tidak menyembunyikan Brief yang belum disetujui. Null bila Brief disetujui atau tidak ada.
 */
export function briefStatusNote(status: string | null | undefined): string | null {
  if (status === 'draft') return 'Brief masih Draft';
  if (status === 'in_review') return 'Brief menunggu persetujuan';
  return null;
}

const STAGE_PARAM_ORDER: FeatureStageParam[] = ['plan', 'prd', 'task'];

export interface FeatureStepperStateInput {
  taskFeatureStage?: 'plan' | 'prd' | 'task' | 'applied' | null;
  taskFeatureStageSource?: 'spec' | 'legacy' | null;
  taskStatus?: string | null;
  featureSpec?: {
    status: 'plan' | 'prd' | 'task' | 'applied';
    completeness?: {
      plan?: { complete: boolean };
      prd?: { complete: boolean };
      tasks?: { complete: boolean };
    };
  } | null;
  briefPending?: boolean;
}

export interface FeatureStepperState {
  currentStage: FeatureStageParam | null;
  currentStageInProgress: boolean;
  disabledStages: FeatureStage[];
  pendingStages: FeatureStage[];
  applied: boolean;
  hasSpec: boolean;
}

/**
 * Menurunkan kondisi stepper Plan · PRD · Task · Apply dari tahap Feature dan Feature Spec
 * agar status selesai, aktif berjalan, dan terkunci konsisten di seluruh siklus hidup Feature.
 */
export function resolveFeatureStepperState({
  taskFeatureStage,
  taskFeatureStageSource,
  taskStatus,
  featureSpec,
  briefPending = false,
}: FeatureStepperStateInput): FeatureStepperState {
  const derivedStage = stageViewForPlanningStage(taskFeatureStage);
  const specStage: FeatureStageParam | null = featureSpec
    ? featureSpec.status === 'plan'
      ? 'plan'
      : featureSpec.status === 'prd'
        ? 'prd'
        : 'task'
    : null;

  const currentStage =
    specStage &&
    (!derivedStage ||
      STAGE_PARAM_ORDER.indexOf(specStage) > STAGE_PARAM_ORDER.indexOf(derivedStage))
      ? specStage
      : derivedStage;

  const hasSpec = Boolean(featureSpec) || taskFeatureStageSource === 'spec';
  const applied = featureSpec ? featureSpec.status === 'applied' : taskFeatureStage === 'applied';

  const currentStageInProgress = featureSpec
    ? featureSpec.status !== 'applied' && currentStage === specStage
    : taskFeatureStageSource === 'spec'
      ? taskFeatureStage !== 'applied'
      : taskStatus !== 'done';

  const applyReady = Boolean(
    featureSpec &&
      featureSpec.status === 'task' &&
      featureSpec.completeness?.plan?.complete &&
      featureSpec.completeness?.prd?.complete &&
      featureSpec.completeness?.tasks?.complete,
  );

  const effectiveSpecStatus =
    featureSpec?.status ?? (taskFeatureStageSource === 'spec' ? taskFeatureStage : null);

  let disabledStages: FeatureStage[];
  if (effectiveSpecStatus === 'plan') {
    disabledStages = ['prd', 'task', 'apply'];
  } else if (effectiveSpecStatus === 'prd') {
    disabledStages = ['task', 'apply'];
  } else if (effectiveSpecStatus === 'task') {
    disabledStages = applyReady ? [] : ['apply'];
  } else {
    disabledStages = ['apply'];
  }

  const pendingStages: FeatureStage[] = [];
  if (briefPending) {
    pendingStages.push('prd');
    if (applied) pendingStages.push('apply');
  }
  if (featureSpec && featureSpec.status !== 'applied') {
    if (featureSpec.status !== 'plan' && featureSpec.completeness?.plan?.complete === false) {
      pendingStages.push('plan');
    }
    if (
      featureSpec.status === 'task' &&
      featureSpec.completeness?.prd?.complete === false &&
      !pendingStages.includes('prd')
    ) {
      pendingStages.push('prd');
    }
  }

  return {
    currentStage,
    currentStageInProgress,
    disabledStages,
    pendingStages,
    applied,
    hasSpec,
  };
}
