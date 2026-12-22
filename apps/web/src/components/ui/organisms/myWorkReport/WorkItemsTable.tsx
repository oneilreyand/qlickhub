import React, { useMemo, useState } from 'react';
import { useIsNarrow } from '../../../../lib/hooks/useMediaQuery';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import type { WorkItemRow, WorkPunctuality } from './types';
import { PUNCTUALITY_ORDER, PUNCTUALITY_SHORT_LABEL, PUNCTUALITY_TONE } from './labels';
import { EffortChip, ReportPill } from './ReportPill';

type GroupBy = 'none' | 'workspace';

/** Rows shown before "Tampilkan n lainnya". */
const VISIBLE_ROWS = 10;

const FAIRNESS_CLASS: Record<WorkItemRow['timeFairness'], string> = {
  tight: 'text-rose-700 dark:text-rose-400',
  fair: 'text-stone-700 dark:text-stone-300',
  loose: 'text-stone-700 dark:text-stone-300',
  unknown: 'text-stone-500 dark:text-stone-400',
};

const HEAD =
  'px-3 py-2 text-left text-xs font-semibold text-stone-500 first:pl-0 last:pr-0 dark:text-stone-400';
const CELL = 'px-3 py-3 text-sm text-stone-700 first:pl-0 last:pr-0 dark:text-stone-300';

export interface WorkItemsTableProps {
  items: WorkItemRow[];
  onOpenItem: (id: string) => void;
  /** Also used by Export CSV, so the page owns it. */
  statusFilter: 'all' | WorkPunctuality;
  onStatusFilterChange: (value: 'all' | WorkPunctuality) => void;
}

export const WorkItemsTable: React.FC<WorkItemsTableProps> = ({
  items,
  onOpenItem,
  statusFilter,
  onStatusFilterChange,
}) => {
  const isNarrow = useIsNarrow();
  const [groupBy, setGroupBy] = useState<GroupBy>('none');
  const [showAll, setShowAll] = useState(false);
  // Columns that would say the same thing on every row are left out.
  const showWorkspace = new Set(items.map((item) => item.workspaceId)).size > 1;
  const showFairness = items.some((item) => item.timeFairness !== 'unknown');
  const columnCount = 4 + Number(showWorkspace) + Number(showFairness);

  const filtered = useMemo(
    () =>
      statusFilter === 'all' ? items : items.filter((item) => item.punctuality === statusFilter),
    [items, statusFilter],
  );
  const visible = showAll ? filtered : filtered.slice(0, VISIBLE_ROWS);
  const hidden = filtered.length - visible.length;

  const groups = useMemo(() => {
    const byWorkspace = groupBy === 'workspace' && showWorkspace;
    const map = new Map<string, { label: string | null; rows: WorkItemRow[] }>();
    for (const row of visible) {
      const key = byWorkspace ? row.workspaceId : 'all';
      const group = map.get(key) ?? { label: byWorkspace ? row.workspaceName : null, rows: [] };
      group.rows.push(row);
      map.set(key, group);
    }
    return [...map];
  }, [visible, groupBy, showWorkspace]);

  const title = (row: WorkItemRow) => (
    <>
      <button
        type="button"
        onClick={() => onOpenItem(row.id)}
        className="-my-1 py-1 text-left text-sm font-semibold text-stone-900 [overflow-wrap:anywhere] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] dark:text-white"
      >
        {row.title}
      </button>
      <span className="block text-[13px] font-normal text-stone-500 dark:text-stone-400">
        {row.featureName}
      </span>
    </>
  );
  const pill = (row: WorkItemRow) => (
    <ReportPill pill={{ label: row.punctualityLabel, tone: PUNCTUALITY_TONE[row.punctuality] }} />
  );
  const schedule = (row: WorkItemRow) => row.scheduleLabel ?? 'Belum dijadwalkan';

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <div className="w-full min-[420px]:w-56">
          <Select
            aria-label="Filter ketepatan"
            value={statusFilter}
            onChange={(event) =>
              onStatusFilterChange(event.target.value as 'all' | WorkPunctuality)
            }
          >
            <option value="all">Ketepatan: Semua</option>
            {PUNCTUALITY_ORDER.map((key) => (
              <option key={key} value={key}>
                Ketepatan: {PUNCTUALITY_SHORT_LABEL[key]}
              </option>
            ))}
          </Select>
        </div>
        {showWorkspace && (
          <div className="w-full min-[420px]:w-56">
            <Select
              aria-label="Kelompokkan"
              value={groupBy}
              onChange={(event) => setGroupBy(event.target.value as GroupBy)}
            >
              <option value="none">Kelompokkan: Tidak ada</option>
              <option value="workspace">Kelompokkan: Workspace</option>
            </Select>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="mt-3 rounded-xl bg-stone-50 px-5 py-8 text-center text-sm text-stone-500 dark:bg-stone-900/60 dark:text-stone-400">
          {items.length === 0
            ? 'Belum ada kerjaan di periode ini.'
            : 'Tidak ada kerjaan dengan status ini.'}
        </p>
      ) : isNarrow ? (
        groups.map(([key, group]) => (
          <section key={key} className="mt-3" aria-label={group.label ?? 'Semua kerjaan'}>
            {group.label && (
              <h3 className="text-xs font-bold text-stone-500 dark:text-stone-400">
                {group.label} · {group.rows.length}
              </h3>
            )}
            <ul className="divide-y divide-stone-100 dark:divide-stone-800">
              {group.rows.map((row) => (
                <li key={row.id} className="space-y-1.5 py-3">
                  {title(row)}
                  {pill(row)}
                  <p className="text-[13px] text-stone-700 dark:text-stone-300">
                    {[
                      showWorkspace ? row.workspaceName : null,
                      schedule(row),
                      row.effort ? `Effort ${row.effort}` : 'Tanpa effort',
                      showFairness && row.timeFairness !== 'unknown' ? row.timeFairnessLabel : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table aria-label="Semua kerjaan" className="w-full min-w-[620px] text-left">
            <thead className="border-y border-stone-100 dark:border-stone-800">
              <tr>
                {[
                  'Kerjaan',
                  ...(showWorkspace ? ['Workspace'] : []),
                  'Effort',
                  'Jadwal',
                  'Ketepatan',
                  ...(showFairness ? ['Kewajaran waktu'] : []),
                ].map((column) => (
                  <th key={column} scope="col" className={HEAD}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map(([key, group]) => (
              <tbody key={key} className="divide-y divide-stone-100 dark:divide-stone-800">
                {group.label && (
                  <tr>
                    <th
                      scope="colgroup"
                      colSpan={columnCount}
                      className="bg-stone-50 px-3 py-2 text-xs font-bold text-stone-500 dark:bg-stone-900/60 dark:text-stone-400"
                    >
                      {group.label} · {group.rows.length}
                    </th>
                  </tr>
                )}
                {group.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" className={CELL}>
                      {title(row)}
                    </th>
                    {showWorkspace && <td className={CELL}>{row.workspaceName}</td>}
                    <td className={CELL}>
                      <EffortChip effort={row.effort} />
                    </td>
                    <td className={`${CELL} whitespace-nowrap`}>{schedule(row)}</td>
                    <td className={CELL}>{pill(row)}</td>
                    {showFairness && (
                      <td className={`${CELL} ${FAIRNESS_CLASS[row.timeFairness]}`}>
                        {row.timeFairnessLabel}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
      {hidden > 0 && (
        <Button
          variant="link"
          className="mt-2 min-h-[44px] font-semibold text-lime-800 underline dark:text-[#B1E743]"
          onClick={() => setShowAll(true)}
        >
          Tampilkan {hidden} lainnya
        </Button>
      )}
    </div>
  );
};
