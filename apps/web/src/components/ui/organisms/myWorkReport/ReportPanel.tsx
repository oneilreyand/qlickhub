import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card } from '../../atoms/Card';

export interface ReportPanelProps {
  title: string;
  count?: number;
  children: React.ReactNode;
  className?: string;
}

const Count: React.FC<{ value?: number }> = ({ value }) =>
  value === undefined ? null : (
    <span className="font-semibold text-stone-500 dark:text-stone-400"> {value}</span>
  );

/** One titled block of the report. */
export const ReportPanel = React.forwardRef<HTMLElement, ReportPanelProps>(
  ({ title, count, children, className = '' }, ref) => {
    const titleId = useId();
    return (
      <Card
        ref={ref}
        tabIndex={-1}
        aria-labelledby={titleId}
        className={`scroll-mt-24 p-4 focus:outline-none sm:p-6 ${className}`}
      >
        <h2 id={titleId} className="text-[17px] font-bold text-stone-900 dark:text-white">
          {title}
          <Count value={count} />
        </h2>
        {children}
      </Card>
    );
  },
);
ReportPanel.displayName = 'ReportPanel';

export interface ReportFoldProps extends ReportPanelProps {
  /** Short fact that stays visible while folded. */
  summary?: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
}

/** A block that can be folded; the summary keeps the important fact visible. */
export const ReportFold = React.forwardRef<HTMLElement, ReportFoldProps>(
  ({ title, count, summary, isOpen, onToggle, children, className = '' }, ref) => {
    const id = useId();
    return (
      <Card
        ref={ref}
        tabIndex={-1}
        aria-labelledby={`${id}-title`}
        className={`scroll-mt-24 focus:outline-none ${className}`}
      >
        <h2 className="text-[17px] font-bold text-stone-900 dark:text-white">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={`${id}-body`}
            onClick={onToggle}
            className="flex min-h-[60px] w-full items-center gap-3 rounded-2xl px-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] sm:px-6"
          >
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
              <span id={`${id}-title`}>
                {title}
                <Count value={count} />
              </span>
              {summary}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`h-5 w-5 shrink-0 text-stone-500 transition-transform dark:text-stone-400 ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </h2>
        {isOpen && (
          <div id={`${id}-body`} className="px-4 pb-5 sm:px-6">
            {children}
          </div>
        )}
      </Card>
    );
  },
);
ReportFold.displayName = 'ReportFold';
