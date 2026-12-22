import React from 'react';
import { Download } from 'lucide-react';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { useIsPhone } from '../../../../lib/hooks/useMediaQuery';

export interface ReportOption {
  value: string;
  label: string;
}

export interface MyWorkReportHeaderProps {
  /** e.g. "Developer di Payment dan Mobile App"; empty while loading. */
  subtitle: string;
  periodOptions: ReportOption[];
  periodValue: string;
  onPeriodChange: (value: string) => void;
  workspaceOptions: ReportOption[];
  workspaceValue: string;
  onWorkspaceChange: (value: string) => void;
  onExportCsv?: () => void;
  /** Export is disabled when the filtered list is empty. */
  exportDisabled?: boolean;
  isExporting?: boolean;
}

export const MyWorkReportHeader: React.FC<MyWorkReportHeaderProps> = ({
  subtitle,
  periodOptions,
  periodValue,
  onPeriodChange,
  workspaceOptions,
  workspaceValue,
  onWorkspaceChange,
  onExportCsv,
  exportDisabled = false,
  isExporting = false,
}) => {
  const isPhone = useIsPhone();
  return (
    <header className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end md:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-[28px] dark:text-white">
          Laporan Saya
        </h1>
        <p className="min-h-5 text-sm text-stone-500 dark:text-stone-400">{subtitle}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 md:flex">
        <div className="md:w-44">
          <Select
            aria-label="Periode laporan"
            value={periodValue}
            onChange={(event) => onPeriodChange(event.target.value)}
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="md:w-48">
          <Select
            aria-label="Filter workspace"
            value={workspaceValue}
            onChange={(event) => onWorkspaceChange(event.target.value)}
          >
            {workspaceOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
        {onExportCsv && (
          <Button
            variant="outline"
            aria-label="Export CSV"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={onExportCsv}
            disabled={exportDisabled}
            isLoading={isExporting}
          >
            {isPhone ? null : 'Export CSV'}
          </Button>
        )}
      </div>
    </header>
  );
};
