import React from 'react';
import { ChevronDown } from 'lucide-react';
import { twMerge } from 'tailwind-merge';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  chevronClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, chevronClassName = '', className = '', id, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={selectId} className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
            {label}
          </label>
        )}
        <div className="relative w-full">
          <select
            id={selectId}
            ref={ref}
            className={twMerge(
              'block min-h-[44px] w-full appearance-none rounded-xl border border-stone-200 bg-white py-[13px] pl-3.5 pr-9 text-xs font-semibold text-stone-700 shadow-xs outline-none transition-colors hover:bg-stone-50 focus:border-[#22201F] focus:ring-2 focus:ring-[#22201F]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:focus:border-stone-700 dark:focus:ring-stone-700/20',
              error
                ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500'
                : '',
              className,
            )}
            {...props}
          />
          <ChevronDown
            aria-hidden="true"
            className={twMerge(
              'pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 dark:text-stone-500',
              chevronClassName,
            )}
          />
        </div>
        {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    );
  },
);

Select.displayName = 'Select';
