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
    <div className="space-y-3 border-b border-stone-200 pb-4 dark:border-stone-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-stone-500 dark:text-stone-400">
            Workspace / {workspaceName}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#22201F] dark:text-white sm:text-3xl">
              Task Hub
            </h1>
            {summary && (
              <div className="flex flex-wrap items-center gap-2 border-stone-200 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400 sm:border-l sm:pl-3">
                <span>
                  <strong className="font-bold text-stone-900 dark:text-stone-100">
                    {summary.totalFeatures}
                  </strong>{' '}
                  Feature
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-bold text-stone-900 dark:text-stone-100">
                    {summary.totalSubtasks}
                  </strong>{' '}
                  Subtask
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {summary.donePercentage}% selesai
                </span>
                {summary.urgentCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      {summary.urgentCount} mendesak
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {canCreateTask && (
            <Button
              variant="primary"
              size="md"
              onClick={onCreateFeature}
              leftIcon={<Plus className="h-5 w-5" />}
            >
              Buat Feature
            </Button>
          )}
        </div>
      </div>

      <div className="lg:hidden">
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenMobileFolders}
          leftIcon={<Folder className="h-4 w-4 text-amber-500" />}
        >
          Lihat Folder
        </Button>
      </div>
    </div>
  );
};
