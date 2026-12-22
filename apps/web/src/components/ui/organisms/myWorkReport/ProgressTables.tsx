import React from 'react';
import { useIsNarrow } from '../../../../lib/hooks/useMediaQuery';
import type { FeatureProgressRow, ReportTarget, TestProgressRow } from './types';
import { ProgressCount } from './ProgressCount';
import { ReportPanel } from './ReportPanel';
import { ReportPill } from './ReportPill';

const HEAD =
  'px-3 py-2 text-left text-xs font-semibold text-stone-500 first:pl-0 last:pr-0 dark:text-stone-400';
const CELL =
  'px-3 py-3 align-middle text-sm text-stone-900 first:pl-0 last:pr-0 dark:text-stone-100';

const Title: React.FC<{
  row: { title: string; target: ReportTarget };
  onOpen: (target: ReportTarget) => void;
}> = ({ row, onOpen }) => (
  <button
    type="button"
    onClick={() => onOpen(row.target)}
    className="-my-1 py-1 text-left font-semibold text-stone-900 [overflow-wrap:anywhere] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] dark:text-white"
  >
    {row.title}
  </button>
);

const Workspace: React.FC<{ name: string }> = ({ name }) => (
  <span className="block text-[13px] font-normal text-stone-500 dark:text-stone-400">{name}</span>
);

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <p className="my-3 rounded-xl bg-stone-50 px-4 py-6 text-center text-sm text-stone-500 dark:bg-stone-900/60 dark:text-stone-400">
    {text}
  </p>
);

function Table({
  label,
  columns,
  children,
}: {
  label: string;
  columns: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table aria-label={label} className="w-full min-w-[640px]">
        <thead className="border-y border-stone-100 dark:border-stone-800">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className={HEAD}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 dark:divide-stone-800">{children}</tbody>
      </table>
    </div>
  );
}

const LIST = 'mt-1 divide-y divide-stone-100 dark:divide-stone-800';
const LIST_HEAD = 'flex flex-wrap items-start justify-between gap-x-3 gap-y-1';

interface Props<T> {
  rows: T[];
  onOpen: (target: ReportTarget) => void;
}

/** QA: how far testing is, and the one thing that holds the sign-off. */
export const TestProgressTable = React.forwardRef<HTMLElement, Props<TestProgressRow>>(
  ({ rows, onOpen }, ref) => {
    const isNarrow = useIsNarrow();
    const title = 'Progres uji per Feature';
    const notes = (row: TestProgressRow) =>
      [
        row.failed ? `${row.failed} gagal` : null,
        row.untestedCriteria ? `${row.untestedCriteria} AC belum diuji` : null,
      ]
        .filter(Boolean)
        .join(', ') || 'Tidak ada AC yang belum diuji';
    return (
      <ReportPanel ref={ref} title={title} count={rows.length} className="pb-2 sm:pb-3">
        {rows.length === 0 ? (
          <Empty text="Belum ada Subtask QA kamu di Feature yang berjalan." />
        ) : isNarrow ? (
          <ul className={LIST}>
            {rows.map((row) => (
              <li key={row.id} className="space-y-2 py-4">
                <div className={LIST_HEAD}>
                  <div className="min-w-0">
                    <Title row={row} onOpen={onOpen} />
                    <Workspace name={row.workspaceName} />
                  </div>
                  <ReportPill pill={row.hold} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <ProgressCount label="Dev siap" value={row.developerReady} />
                  <ProgressCount label="Test Case diuji" value={row.testCases} />
                </div>
                <p className="text-[13px] text-stone-700 dark:text-stone-300">{notes(row)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Table
            label={title}
            columns={[
              'Feature',
              'Dev siap',
              'Test Case diuji',
              'Gagal',
              'AC belum diuji',
              'Yang menahan sign-off',
            ]}
          >
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className={`${CELL} text-left`}>
                  <Title row={row} onOpen={onOpen} />
                  <Workspace name={row.workspaceName} />
                </th>
                <td className={CELL}>
                  <ProgressCount value={row.developerReady} />
                </td>
                <td className={CELL}>
                  <ProgressCount value={row.testCases} />
                </td>
                <td className={`${CELL} tabular-nums`}>{row.failed}</td>
                <td className={`${CELL} tabular-nums`}>{row.untestedCriteria}</td>
                <td className={CELL}>
                  <ReportPill pill={row.hold} />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </ReportPanel>
    );
  },
);
TestProgressTable.displayName = 'TestProgressTable';

/** Planner: which Features are safe, whose turn it is, and what needs attention. */
export const FeatureProgressTable = React.forwardRef<HTMLElement, Props<FeatureProgressRow>>(
  ({ rows, onOpen }, ref) => {
    const isNarrow = useIsNarrow();
    const title = 'Progres Feature';
    return (
      <ReportPanel ref={ref} title={title} count={rows.length} className="pb-2 sm:pb-3">
        {rows.length === 0 ? (
          <Empty text="Tidak ada Feature berjalan di periode ini." />
        ) : isNarrow ? (
          <ul className={LIST}>
            {rows.map((row) => (
              <li key={row.id} className="space-y-2 py-4">
                <div className={LIST_HEAD}>
                  <div className="min-w-0">
                    <Title row={row} onOpen={onOpen} />
                    <Workspace name={row.workspaceName} />
                  </div>
                  <span className="flex flex-wrap items-center gap-2 text-[13px] text-stone-500 dark:text-stone-400">
                    {row.dueLabel && `Tenggat ${row.dueLabel}`}
                    {row.duePill && <ReportPill pill={row.duePill} />}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <ProgressCount label="Dev selesai" value={row.developer} />
                  <ProgressCount label="QA selesai" value={row.qa} />
                </div>
                <p className="text-[13px] text-stone-700 dark:text-stone-300">
                  <strong className="font-semibold">Sedang di {row.holderLabel}.</strong>{' '}
                  {row.attention}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <Table
            label={title}
            columns={[
              'Feature',
              'Tenggat',
              'Dev selesai',
              'QA selesai',
              'Sedang di',
              'Perlu diperhatikan',
            ]}
          >
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className={`${CELL} text-left`}>
                  <Title row={row} onOpen={onOpen} />
                  <Workspace name={row.workspaceName} />
                </th>
                <td className={CELL}>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {row.dueLabel && <span className="whitespace-nowrap">{row.dueLabel}</span>}
                    {row.duePill && <ReportPill pill={row.duePill} className="whitespace-nowrap" />}
                  </span>
                </td>
                <td className={CELL}>
                  <ProgressCount value={row.developer} />
                </td>
                <td className={CELL}>
                  <ProgressCount value={row.qa} />
                </td>
                <td className={CELL}>{row.holderLabel}</td>
                <td className={CELL}>{row.attention}</td>
              </tr>
            ))}
          </Table>
        )}
      </ReportPanel>
    );
  },
);
FeatureProgressTable.displayName = 'FeatureProgressTable';
