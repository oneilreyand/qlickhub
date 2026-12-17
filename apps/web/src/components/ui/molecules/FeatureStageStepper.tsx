import React from 'react';
import { Check } from 'lucide-react';
import { FEATURE_STAGE_LABELS, type FeatureStage } from '../../../lib/utils/featureStages';

const ORDER: FeatureStage[] = ['plan', 'prd', 'task', 'apply'];

export interface FeatureStageStepperProps {
  /** Tahap Feature saat ini; tahap sebelumnya ditandai selesai. */
  currentStage: FeatureStage;
  /** Tahap yang sedang dilihat; null bila yang dibuka adalah bagian di baris atas. */
  selectedStage: FeatureStage | null;
  onSelect: (stage: FeatureStage) => void;
  /** Satu baris ringkasan per tahap, mis. "3 requirement · 7 AC". */
  summaries?: Partial<Record<FeatureStage, string>>;
  /** Tahap yang belum bisa dibuka, mis. Apply sebelum P5b. */
  disabledStages?: FeatureStage[];
  /** Feature sudah tersimpan penuh, jadi Apply ikut ditandai selesai. */
  applied?: boolean;
  /** Feature dimulai dari Plan (punya Feature Spec), jadi Apply tersedia setelah Plan dan PRD. */
  hasSpec?: boolean;
  /**
   * Tahap saat ini masih dikerjakan (mis. Plan di Feature Spec belum lengkap), jadi tidak diberi
   * centang; hanya tahap sebelumnya yang selesai.
   */
  currentStageInProgress?: boolean;
  /**
   * UXP-6 (F8): tahap yang belum selesai walau sudah dilewati, mis. PRD selama Brief belum
   * disetujui. Tahap ini tidak diberi centang.
   */
  pendingStages?: FeatureStage[];
  className?: string;
}

export const FeatureStageStepper: React.FC<FeatureStageStepperProps> = ({
  currentStage,
  selectedStage,
  onSelect,
  summaries = {},
  disabledStages = [],
  applied = false,
  hasSpec = false,
  currentStageInProgress = false,
  pendingStages = [],
  className = '',
}) => {
  const currentIndex = ORDER.indexOf(currentStage);

  return (
    <nav aria-label="Tahap Feature" className={className}>
      <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {ORDER.map((stage, index) => {
          const isDisabled = disabledStages.includes(stage);
          const isSelected = !isDisabled && selectedStage === stage;
          const isDone =
            !pendingStages.includes(stage) &&
            (index < currentIndex ||
              (index === currentIndex && !currentStageInProgress) ||
              (stage === 'apply' && applied));
          const isCurrent = index === currentIndex;
          const isActiveInProgress = isCurrent && !isDone && !applied;
          const tone = isSelected
            ? 'border-2 border-stone-900 bg-white dark:border-[#B1E743] dark:bg-stone-900'
            : isDone
              ? 'border border-[#B1E743]/70 bg-[#F1F9DC] dark:border-[#3F6212] dark:bg-[#253014]'
              : isActiveInProgress
                ? 'border border-stone-400 bg-stone-50 dark:border-[#B1E743]/60 dark:bg-stone-900/70'
                : 'border border-dashed border-stone-300 bg-transparent dark:border-stone-700';
          return (
            <li key={stage}>
              <button
                type="button"
                disabled={isDisabled}
                aria-current={isSelected ? 'step' : undefined}
                title={
                  isDisabled
                    ? stage === 'apply'
                      ? applied
                        ? 'Sudah diterapkan'
                        : hasSpec
                          ? currentStage === 'task'
                            ? 'Lengkapi draf Task dulu, lalu terapkan dari tahap Task'
                            : 'Lengkapi Plan dan PRD dulu, lalu terapkan dari tahap Task'
                          : 'Apply hanya untuk Feature yang dimulai dari Plan (Plan → PRD → Task)'
                      : 'Lengkapi tahap sebelumnya dulu'
                    : undefined
                }
                onClick={() => onSelect(stage)}
                className={`flex min-h-12 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] disabled:cursor-not-allowed disabled:opacity-60 ${tone}`}
              >
                <span
                  aria-hidden="true"
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    isDone
                      ? 'bg-[#7CB518] text-white'
                      : isSelected
                        ? 'bg-stone-900 text-white dark:bg-[#B1E743] dark:text-[#141413]'
                        : isActiveInProgress
                          ? 'border-2 border-stone-700 text-stone-900 dark:border-[#B1E743] dark:text-[#B1E743]'
                          : 'border border-stone-300 text-stone-500 dark:border-stone-600 dark:text-stone-400'
                  }`}
                >
                  {isDone ? <Check className="h-4 w-4" /> : index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-stone-900 dark:text-stone-100">
                    {FEATURE_STAGE_LABELS[stage]}
                    {isCurrent && !applied && (
                      <span className="sr-only"> (tahap Feature saat ini)</span>
                    )}
                  </span>
                  {summaries[stage] && (
                    <span className="block truncate text-xs text-stone-600 dark:text-stone-400">
                      {summaries[stage]}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
