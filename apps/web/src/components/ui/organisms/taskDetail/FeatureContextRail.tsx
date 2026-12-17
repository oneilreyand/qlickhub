import React, { useEffect, useState } from 'react';
import { Bug, History, MessageSquare, ShieldCheck } from 'lucide-react';
import type { TaskActivity } from '@qlick/contracts';
import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';

export type FeatureContextRailTab = 'rilis' | 'diskusi' | 'aktivitas';

export interface FeatureContextRailProps {
  /** Stage-specific summary rail (Plan / PRD / Task / Checklist). */
  stageRail?: React.ReactNode;
  /** PO/Owner/Admin release assurance panel (`?fokus=rilis` jumps here). */
  releasePanel?: React.ReactNode;
  /** Discussion + Handoff timeline node. */
  discussionSlot?: React.ReactNode;
  /** Feature bug summary rail. */
  bugRail?: React.ReactNode;
  /** Recent activity list. */
  activities?: TaskActivity[];
  isLoadingActivity?: boolean;
  activityError?: string | null;
  commentCount?: number;
  unreadCommentCount?: number;
  activeBugCount?: number;
  /** When true (e.g. `?fokus=rilis`), auto-selects the `rilis` tab. */
  focusRelease?: boolean;
  /** External request counter/tab to focus a rail tab (e.g. clicking Readiness pill). */
  requestedTab?: { tab: FeatureContextRailTab; seq: number } | null;
  onOpenFullActivity?: () => void;
  onOpenFullBugs?: () => void;
}

function formatActivityTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatActivityAction(action: string): string {
  switch (action) {
    case 'created':
      return 'membuat Feature';
    case 'updated':
      return 'memperbarui detail';
    case 'status_changed':
      return 'mengubah status';
    case 'priority_changed':
      return 'mengubah prioritas';
    case 'moved_folder':
      return 'memindahkan folder';
    case 'dates_changed':
      return 'mengubah jadwal';
    case 'comment_added':
      return 'menambah komentar';
    case 'qa.sign_off.created':
      return 'mencatat QA Sign-off';
    case 'release.decision.created':
      return 'mencatat Keputusan Rilis';
    case 'completed':
      return 'menandai selesai';
    default:
      return action.replace(/[._]+/g, ' ');
  }
}

/**
 * ClickUp-style sticky contextual right rail for Feature Detail (`FeatureDetailPage`).
 * Keeps Release Gate/Stage Readiness, Discussion/Handoff, and Activity/Bugs 1 click away.
 */
export const FeatureContextRail: React.FC<FeatureContextRailProps> = ({
  stageRail,
  releasePanel,
  discussionSlot,
  bugRail,
  activities = [],
  isLoadingActivity = false,
  activityError = null,
  commentCount = 0,
  unreadCommentCount = 0,
  activeBugCount = 0,
  focusRelease = false,
  requestedTab = null,
  onOpenFullActivity,
  onOpenFullBugs,
}) => {
  const [activeTab, setActiveTab] = useState<FeatureContextRailTab>('rilis');

  useEffect(() => {
    if (focusRelease) setActiveTab('rilis');
  }, [focusRelease]);

  useEffect(() => {
    if (requestedTab) setActiveTab(requestedTab.tab);
  }, [requestedTab]);

  const recentActivities = activities.slice(0, 5);

  const tabs: Array<{
    id: FeatureContextRailTab;
    label: string;
    shortLabel?: string;
    icon: React.ReactNode;
    badge?: string | number;
  }> = [
    {
      id: 'rilis',
      label: 'Rilis & Gate',
      icon: <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: 'diskusi',
      label: `Diskusi (${commentCount})`,
      icon: <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />,
      badge: unreadCommentCount > 0 ? `+${unreadCommentCount}` : undefined,
    },
    {
      id: 'aktivitas',
      label: 'Aktivitas & Bug',
      shortLabel: 'Aktivitas',
      icon: <History className="h-3.5 w-3.5" aria-hidden="true" />,
      badge: activeBugCount > 0 ? activeBugCount : undefined,
    },
  ];

  return (
    <div
      data-testid="feature-context-rail"
      className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24"
    >
      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-[#1C1A19]">
        <div
          role="tablist"
          aria-label="Panel konteks Feature"
          className="flex items-stretch border-b border-stone-200/80 px-1.5 pt-1.5 dark:border-stone-800"
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`rail-tab-${tab.id}`}
                aria-label={tab.label}
                aria-selected={isSelected}
                aria-controls={`rail-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center gap-1 border-b-2 px-1.5 py-2 text-[11px] font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7CB518] ${
                  isSelected
                    ? 'border-[#7CB518] text-stone-900 dark:border-[#B1E743] dark:text-stone-100'
                    : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                {tab.icon}
                <span>{tab.shortLabel ?? tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="rounded-full bg-[#B1E743] px-1.5 py-0.5 text-[10px] font-extrabold text-[#141413]">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-4">
          {activeTab === 'rilis' && (
            <div
              role="tabpanel"
              id="rail-panel-rilis"
              aria-labelledby="rail-tab-rilis"
              className="space-y-4"
            >
              {stageRail}
              {releasePanel && (
                <section aria-label="Keputusan rilis" className="min-w-0">
                  {releasePanel}
                </section>
              )}
              {!stageRail && !releasePanel && (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Ringkasan tahap dan gerbang rilis Feature tampil di sini.
                </p>
              )}
            </div>
          )}

          {activeTab === 'diskusi' && (
            <div
              role="tabpanel"
              id="rail-panel-diskusi"
              aria-labelledby="rail-tab-diskusi"
              className="space-y-4"
            >
              {discussionSlot ?? (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Diskusi tim belum tersedia untuk item ini.
                </p>
              )}
            </div>
          )}

          {activeTab === 'aktivitas' && (
            <div
              role="tabpanel"
              id="rail-panel-aktivitas"
              aria-labelledby="rail-tab-aktivitas"
              className="space-y-4"
            >
              {bugRail ??
                (onOpenFullBugs && (
                  <div className="flex items-center justify-between rounded-xl border border-stone-200/80 p-3 dark:border-stone-800">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
                      <Bug className="h-4 w-4" aria-hidden="true" />
                      Bug Feature ({activeBugCount})
                    </span>
                    <Button size="sm" variant="outline" onClick={onOpenFullBugs}>
                      Lihat Bug
                    </Button>
                  </div>
                ))}

              <div className="space-y-2 border-t border-stone-200/80 pt-3 dark:border-stone-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                    Aktivitas Terbaru
                  </h3>
                  {onOpenFullActivity && (
                    <Button size="sm" variant="ghost" onClick={onOpenFullActivity}>
                      Lihat semua
                    </Button>
                  )}
                </div>

                {isLoadingActivity ? (
                  <div className="space-y-2" aria-label="Memuat aktivitas">
                    <Skeleton className="h-10 w-full rounded-xl" />
                    <Skeleton className="h-10 w-full rounded-xl" />
                  </div>
                ) : activityError ? (
                  <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                    {activityError}
                  </p>
                ) : recentActivities.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {recentActivities.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-stone-100 bg-stone-50/70 p-2.5 dark:border-stone-800 dark:bg-stone-900/40"
                      >
                        <p className="font-semibold text-stone-800 dark:text-stone-200">
                          {item.actorName || 'Anggota tim'} · {formatActivityAction(item.action)}
                        </p>
                        {item.createdAt && (
                          <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                            {formatActivityTime(item.createdAt)}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Belum ada aktivitas tercatat.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
