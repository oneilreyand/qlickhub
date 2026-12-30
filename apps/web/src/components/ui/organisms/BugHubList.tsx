import React from 'react';
import { Bug as BugIcon, Inbox } from 'lucide-react';
import type { BugHubItem } from '@qlick/contracts';
import { Alert } from '../atoms/Alert';
import { Badge } from '../atoms/Badge';
import { Button } from '../atoms/Button';
import { Skeleton } from '../atoms/Skeleton';
import { BugStatusBadge } from '../molecules/BugStatusBadge';
import { EmptyState } from '../molecules/EmptyState';
import {
  BUG_ENVIRONMENT_LABELS,
  BUG_SEVERITY_LABELS,
  BUG_SOURCE_LABELS,
  bugScopeLabel,
  formatBugAge,
} from '../../../lib/utils/bugLabels';

/**
 * Bug Hub list (BUG-SOURCES BI-P3, AC-4.1): one row per Bug the API returned, card layout on
 * phones and a column grid from `md`. Age is computed from `createdAt` for display only.
 */

export interface BugHubListProps {
  bugs: BugHubItem[] | null;
  isLoading: boolean;
  error: string | null;
  emptyTitle: string;
  emptyDescription: string;
  showWorkspace: boolean;
  /** Workspaces where the viewer may triage; rows there with `needs_triage` show "Triase". */
  triageWorkspaceIds: string[];
  now?: Date;
  onRetry: () => void;
  onOpen: (bug: BugHubItem) => void;
}

const severityVariant = (severity: BugHubItem['severity']) =>
  severity === 'critical' || severity === 'high' ? 'blocked' : 'neutral';

export const BugHubList: React.FC<BugHubListProps> = ({
  bugs,
  isLoading,
  error,
  emptyTitle,
  emptyDescription,
  showWorkspace,
  triageWorkspaceIds,
  now,
  onRetry,
  onOpen,
}) => {
  if (isLoading) {
    return (
      <div className="space-y-2" aria-label="Memuat daftar bug">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-2">
        <Alert tone="error" title="Daftar bug gagal dimuat">
          {error}
        </Alert>
        <Button size="sm" variant="outline" onClick={onRetry}>
          Coba lagi
        </Button>
      </div>
    );
  }
  if (!bugs || bugs.length === 0) {
    return (
      <EmptyState
        icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
        title={emptyTitle}
        illustration="no-bugs"
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800">
      <div
        className="hidden grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_4rem_6rem] gap-3 border-b border-stone-200 bg-stone-50 px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-stone-500 md:grid dark:border-stone-800 dark:bg-stone-900/60 dark:text-stone-400"
        aria-hidden="true"
      >
        <span>Judul</span>
        <span>Sumber</span>
        <span>Severity</span>
        <span>Feature</span>
        <span>Assignee</span>
        <span>Umur</span>
        <span className="text-right">Aksi</span>
      </div>
      <ul className="divide-y divide-stone-200 dark:divide-stone-800">
        {bugs.map((bug) => {
          const canTriage =
            bug.status === 'needs_triage' && triageWorkspaceIds.includes(bug.workspace.id);
          return (
            <li key={bug.id}>
              <button
                type="button"
                onClick={() => onOpen(bug)}
                aria-label={`${bug.title} — ${canTriage ? 'triase' : 'buka'}`}
                className="grid min-h-11 w-full grid-cols-1 gap-1.5 px-4 py-3 text-left hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B1E743] md:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_4rem_6rem] md:items-center md:gap-3 dark:hover:bg-stone-900/60"
              >
                <span className="min-w-0 space-y-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
                    <BugIcon className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                    <span className="truncate">{bug.title}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                    <BugStatusBadge status={bug.status} />
                    {showWorkspace && <span>{bug.workspace.name}</span>}
                    <span>{BUG_ENVIRONMENT_LABELS[bug.environment]}</span>
                    <span>· {bugScopeLabel(bug.scope)}</span>
                  </span>
                </span>
                <span className="text-xs text-stone-700 dark:text-stone-300">
                  <span className="md:hidden">Sumber: </span>
                  {BUG_SOURCE_LABELS[bug.source]}
                </span>
                <span>
                  <Badge variant={severityVariant(bug.severity)}>
                    {BUG_SEVERITY_LABELS[bug.severity]}
                    {bug.status === 'needs_triage' ? '?' : ''}
                  </Badge>
                </span>
                <span className="truncate text-xs text-stone-700 dark:text-stone-300">
                  <span className="md:hidden">Feature: </span>
                  {bug.featureTask.title}
                </span>
                <span className="truncate text-xs text-stone-700 dark:text-stone-300">
                  <span className="md:hidden">Assignee: </span>
                  {bug.assignee?.name ?? 'Belum ditugaskan'}
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  <span className="md:hidden">Umur: </span>
                  {formatBugAge(bug.createdAt, now)}
                </span>
                <span className="text-xs font-semibold text-stone-900 md:text-right dark:text-stone-100">
                  {canTriage ? 'Triase →' : 'Buka →'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
