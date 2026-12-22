import React, { useRef, useState } from 'react';
import { useIsPhone } from '../../../../lib/hooks/useMediaQuery';
import { Button } from '../../atoms/Button';
import { CompletedSummary } from './CompletedSummary';
import { CrossWorkspaceLinks } from './CrossWorkspaceLinks';
import { DailyLoadChart } from './DailyLoadChart';
import { FeatureProgressTable, TestProgressTable } from './ProgressTables';
import { ReportEntryList } from './ReportEntryList';
import { ReportFold } from './ReportPanel';
import { ReportPill } from './ReportPill';
import { ReportSummaryCards } from './ReportSummaryCards';
import { WorkItemsTable } from './WorkItemsTable';
import type {
  MyWorkReportData,
  ReportBlock,
  ReportSummaryCard,
  ReportTarget,
  RoleSectionViewData,
  WorkPunctuality,
} from './types';

export interface RoleSectionViewProps {
  data: MyWorkReportData;
  section: RoleSectionViewData;
  onOpen: (target: ReportTarget) => void;
  onOpenItem: (id: string) => void;
  onSeeConflictCause: () => void;
  statusFilter: 'all' | WorkPunctuality;
  onStatusFilterChange: (value: 'all' | WorkPunctuality) => void;
}

/**
 * ROLE-REPORTS: one kind of work. The order is the same for every role: numbers, whose turn it
 * is, progress, what was finished, then the detail that can be folded.
 */
export const RoleSectionView: React.FC<RoleSectionViewProps> = ({
  data,
  section,
  onOpen,
  onOpenItem,
  onSeeConflictCause,
  statusFilter,
  onStatusFilterChange,
}) => {
  const isPhone = useIsPhone();
  const [loadToggled, setLoadToggled] = useState<boolean | null>(null);
  const [itemsToggled, setItemsToggled] = useState<boolean | null>(null);
  const isLoadOpen = loadToggled ?? (!isPhone && data.dailyLoad.isOverloaded);
  const isItemsOpen = itemsToggled ?? !isPhone;
  const blocks = useRef<Partial<Record<ReportBlock, HTMLElement | null>>>({});
  const block = (key: ReportBlock) => (node: HTMLElement | null) => {
    blocks.current[key] = node;
  };

  const selectCard = (card: ReportSummaryCard) => {
    if (card.block === 'items') {
      setItemsToggled(true);
      onStatusFilterChange(card.punctuality ?? 'all');
    }
    const node = blocks.current[card.block];
    node?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    node?.focus({ preventScroll: true });
  };

  const items = data.items.filter((item) => item.role === section.role);
  const { side } = section;

  return (
    <div className="space-y-5">
      <ReportSummaryCards cards={section.cards} onSelect={selectCard} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <ReportEntryList
          ref={block('actions')}
          title="Giliran kamu"
          entries={section.actions}
          emptyText="Tidak ada yang menunggu tindakanmu."
          onOpen={onOpen}
        >
          {section.actionsNote && (
            <p className="border-t border-stone-100 py-3 text-[13px] text-stone-500 dark:border-stone-800 dark:text-stone-400">
              {section.actionsNote}
            </p>
          )}
        </ReportEntryList>
        <ReportEntryList
          ref={block('side')}
          title={side.title}
          entries={side.entries}
          emptyText={side.emptyText}
          onOpen={onOpen}
        >
          {side.links.map((link) => (
            <Button
              key={link.target.workspaceId}
              variant="outline"
              className="mb-3 w-full"
              onClick={() => onOpen(link.target)}
            >
              {link.label}
            </Button>
          ))}
        </ReportEntryList>
      </div>
      {section.testProgress && (
        <TestProgressTable ref={block('progress')} rows={section.testProgress} onOpen={onOpen} />
      )}
      {section.featureProgress && (
        <FeatureProgressTable
          ref={block('progress')}
          rows={section.featureProgress}
          onOpen={onOpen}
        />
      )}
      <CompletedSummary groups={section.completed} onOpen={onOpen} />
      {section.role !== 'planner' && (
        <ReportFold
          title="Beban kerja harian"
          summary={
            data.dailyLoad.isOverloaded ? (
              <ReportPill pill={data.dailyLoad.summary} />
            ) : (
              <span className="text-[13px] font-normal text-stone-500 dark:text-stone-400">
                {data.dailyLoad.summary.label}
              </span>
            )
          }
          isOpen={isLoadOpen}
          onToggle={() => setLoadToggled(!isLoadOpen)}
        >
          <DailyLoadChart
            load={data.dailyLoad}
            workspaces={data.workspaces}
            onSeeConflictCause={onSeeConflictCause}
          />
        </ReportFold>
      )}
      <CrossWorkspaceLinks links={data.crossWorkspace} />
      {section.role === 'developer' && (
        <ReportFold
          ref={block('items')}
          title="Semua kerjaan"
          count={items.length}
          isOpen={isItemsOpen}
          onToggle={() => setItemsToggled(!isItemsOpen)}
        >
          <WorkItemsTable
            items={items}
            onOpenItem={onOpenItem}
            statusFilter={statusFilter}
            onStatusFilterChange={onStatusFilterChange}
          />
        </ReportFold>
      )}
    </div>
  );
};
