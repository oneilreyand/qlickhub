import React from 'react';
import { Plus, Folder } from 'lucide-react';
import { Button } from '../../atoms/Button';

export interface TaskHubHeaderSummary {
  totalFeatures: number;
  totalSubtasks: number;
  donePercentage: number;
  urgentCount: number;
}

interface TaskHubHeaderProps {
  workspaceName: string;
  canCreateTask: boolean;
  summary?: TaskHubHeaderSummary;
  /**
   * Satu-satunya jalan membuat Feature (SINGLE-FEATURE-ENTRY): judul + ide membuka tahap Plan,
   * lalu PRD dan Task, sesuai alur Plan → PRD → Task → Apply.
   */
  onCreateFeature: () => void;
  onOpenMobileFolders: () => void;
}

export const TaskHubHeader: React.FC<TaskHubHeaderProps> = ({
  workspaceName,
  canCreateTask,
  summary,
  onCreateFeature,
  onOpenMobileFolders,
}) => {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="mb-0.5 text-[11px] font-semibold tracking-wide text-stone-500 dark:text-stone-400">
            Workspace / {workspaceName}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#141413] dark:text-white">
              Task Hub
            </h1>
            {summary && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="inline-flex items-center rounded-full border border-stone-200 bg-white px-2.5 py-0.5 font-semibold text-stone-700 shadow-2xs dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-200">
                  {summary.totalFeatures} Feature
                </span>
                <span className="inline-flex items-center rounded-full border border-stone-200 bg-white px-2.5 py-0.5 font-semibold text-stone-700 shadow-2xs dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-200">
                  {summary.totalSubtasks} Subtask
                </span>
                <span className="inline-flex items-center rounded-full border border-stone-200 bg-white px-2.5 py-0.5 font-semibold text-emerald-700 shadow-2xs dark:border-stone-700 dark:bg-[#1C1A19] dark:text-emerald-400">
                  {summary.donePercentage}% selesai
                </span>
                {summary.urgentCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-white px-2.5 py-0.5 font-semibold text-rose-600 shadow-2xs dark:border-rose-900/70 dark:bg-[#1C1A19] dark:text-rose-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true" />
                    {summary.urgentCount} mendesak
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="lg:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenMobileFolders}
              leftIcon={<Folder className="h-4 w-4 text-stone-500 dark:text-stone-400" />}
            >
              Lihat Folder
            </Button>
          </div>
          {canCreateTask && (
            <Button
              variant="primary"
              size="md"
              onClick={onCreateFeature}
              leftIcon={<Plus className="h-4 w-4" />}
              className="font-bold shadow-xs"
            >
              Buat Feature
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
