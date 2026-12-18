import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { Button } from '../../atoms/Button';
import { FormattedText } from '../../molecules/FormattedText';

export interface ExpandableSpecSectionProps {
  id?: string;
  title: string;
  content: string | null | undefined;
  emptyText?: string;
  /** Panjang karakter minimum sebelum tombol Perluas/Lipat deskripsi ditampilkan. */
  collapseThreshold?: number;
  defaultExpanded?: boolean;
  headerAction?: React.ReactNode;
  className?: string;
}

/**
 * Kartu deskripsi/spesifikasi bergaya ClickUp dengan pratinjau ringkas dan tombol
 * Perluas/Lipat deskripsi untuk konten panjang.
 */
export const ExpandableSpecSection: React.FC<ExpandableSpecSectionProps> = ({
  id = 'task-spec-section',
  title,
  content,
  emptyText = 'Belum ada deskripsi pekerjaan.',
  collapseThreshold = 280,
  defaultExpanded = false,
  headerAction,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const trimmed = content?.trim() ?? '';

  const isLong = useMemo(() => {
    if (!trimmed) return false;
    const lineCount = trimmed.split(/\r?\n/).length;
    return trimmed.length > collapseThreshold || lineCount > 6;
  }, [trimmed, collapseThreshold]);

  return (
    <section
      aria-labelledby={id}
      className={`rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800 dark:bg-[#1C1A19] ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2
          id={id}
          className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100"
        >
          <FileText className="h-4 w-4 text-stone-500 dark:text-stone-400" aria-hidden="true" />
          {title}
        </h2>
        {headerAction}
      </div>

      {trimmed ? (
        <>
          <div className={!expanded && isLong ? 'relative max-h-40 overflow-hidden' : ''}>
            <FormattedText
              content={trimmed}
              className="text-sm leading-relaxed text-stone-700 dark:text-stone-300"
            />
            {!expanded && isLong && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white via-white/85 to-transparent dark:from-[#1C1A19] dark:via-[#1C1A19]/85"
              />
            )}
          </div>
          {isLong && (
            <div className="mt-2 border-t border-stone-100 pt-2 dark:border-stone-800/70">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={expanded}
                onClick={() => setExpanded((current) => !current)}
                className="!min-h-[32px] h-auto px-2 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                leftIcon={
                  expanded ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                {expanded ? 'Lipat deskripsi' : 'Perluas deskripsi'}
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-stone-500 dark:text-stone-400">{emptyText}</p>
      )}
    </section>
  );
};
