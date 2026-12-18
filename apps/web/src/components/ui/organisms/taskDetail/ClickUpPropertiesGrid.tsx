import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '../../atoms/Button';

export interface ClickUpPropertyItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  value: React.ReactNode;
  /** Tandai true bila nilai belum diisi agar dapat disembunyikan lewat "Lipat properti kosong". */
  isEmpty?: boolean;
}

export interface ClickUpPropertiesGridProps {
  items: ClickUpPropertyItem[];
  ariaLabel?: string;
  collapsibleEmpty?: boolean;
  defaultHideEmpty?: boolean;
  headerAction?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Grid properti 2 kolom bergaya ClickUp (`KEY · VALUE`) untuk detail Feature dan Subtask.
 * Mendukung lipat/tampilkan properti kosong serta pasangan warna Light/Dark (`UI-005`).
 */
export const ClickUpPropertiesGrid: React.FC<ClickUpPropertiesGridProps> = ({
  items,
  ariaLabel = 'Info subtask',
  collapsibleEmpty = true,
  defaultHideEmpty = false,
  headerAction,
  footer,
  className = '',
}) => {
  const [hideEmpty, setHideEmpty] = useState(defaultHideEmpty);

  const emptyCount = useMemo(() => items.filter((item) => item.isEmpty).length, [items]);
  const visibleItems = useMemo(
    () => (hideEmpty ? items.filter((item) => !item.isEmpty) : items),
    [hideEmpty, items],
  );

  return (
    <aside
      aria-label={ariaLabel}
      className={`rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 dark:border-stone-800 dark:bg-[#1C1A19] ${className}`}
    >
      {headerAction && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3 dark:border-stone-800/80">
          {headerAction}
        </div>
      )}

      <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
        {visibleItems.map((item) => (
          <div
            key={item.id}
            className="flex min-w-0 items-center gap-3 border-b border-stone-100 py-2.5 text-sm dark:border-stone-800/70"
          >
            <dt className="flex w-28 shrink-0 items-center gap-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
              {item.icon && (
                <span aria-hidden="true" className="text-stone-400 dark:text-stone-500">
                  {item.icon}
                </span>
              )}
              <span className="truncate">{item.label}</span>
            </dt>
            <dd
              className={`min-w-0 flex-1 text-sm ${
                item.isEmpty
                  ? 'text-stone-400 dark:text-stone-500'
                  : 'text-stone-900 dark:text-stone-100'
              }`}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      {(collapsibleEmpty && emptyCount > 0) || footer ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
          {collapsibleEmpty && emptyCount > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={!hideEmpty}
              onClick={() => setHideEmpty((current) => !current)}
              className="!min-h-[32px] h-auto px-2 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              leftIcon={
                hideEmpty ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              {hideEmpty
                ? `Tampilkan properti kosong (${emptyCount})`
                : `Lipat properti kosong (${emptyCount})`}
            </Button>
          ) : (
            <span />
          )}
          {footer}
        </div>
      ) : null}
    </aside>
  );
};
