import React, { useState } from 'react';
import { Check, Copy, CornerUpRight, Layers } from 'lucide-react';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';

export interface SubtaskHeaderBarProps {
  taskId: string;
  kindLabel?: string;
  areaLabel?: string;
  parentTitle?: string | null;
  parentPrefix?: string;
  onOpenParent?: () => void;
  className?: string;
}

/**
 * Bilah konteks hierarki & ID subtask bergaya ClickUp:
 * pill jenis, pill Area, ID pendek yang dapat disalin, serta tautan Feature induk.
 */
export const SubtaskHeaderBar: React.FC<SubtaskHeaderBarProps> = ({
  taskId,
  kindLabel = 'Subtask',
  areaLabel,
  parentTitle,
  parentPrefix = 'Subtask dari',
  onOpenParent,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const shortId = taskId.length > 8 ? taskId.slice(0, 8) : taskId;

  const handleCopyId = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(taskId);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-400 ${className}`}
    >
      <Badge variant="neutral" size="sm" className="gap-1 font-semibold">
        <Layers className="h-3 w-3" aria-hidden="true" />
        {kindLabel}
      </Badge>

      {areaLabel && areaLabel !== '—' && (
        <Badge variant="brand" size="sm" className="font-bold">
          {areaLabel}
        </Badge>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`Salin ID subtask ${shortId}`}
        onClick={() => void handleCopyId()}
        className="!min-h-[28px] h-auto rounded-md border border-stone-200/80 bg-stone-50 px-2 py-0.5 font-mono text-[11px] font-medium text-stone-600 hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-stone-100"
        rightIcon={
          copied ? (
            <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3 text-stone-400 dark:text-stone-500" aria-hidden="true" />
          )
        }
      >
        #{shortId}
        {copied ? ' · Disalin' : ''}
      </Button>

      {parentTitle && onOpenParent && (
        <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400">
          <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
            ·
          </span>
          <span>{parentPrefix}</span>
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rounded-full bg-[#B1E743] ring-2 ring-[#B1E743]/30"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenParent}
            className="!min-h-[28px] h-auto max-w-full truncate px-1.5 py-0.5 text-xs font-semibold text-stone-800 underline decoration-stone-300 underline-offset-2 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-200 dark:decoration-stone-700 dark:hover:bg-stone-800 dark:hover:text-white"
            rightIcon={<CornerUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />}
          >
            {parentTitle}
          </Button>
        </span>
      )}
    </div>
  );
};
