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
