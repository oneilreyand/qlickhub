import React from 'react';
import { ArrowRight, Calendar, Clock, Flag, Hand, PanelRightOpen } from 'lucide-react';
import type { WorkQueueItem } from '@qlick/contracts';
import { priorityLabel, workStatusLabel } from '../../../../lib/utils/workLabels';
import { queueReasonText } from '../../../../lib/utils/queueReason';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { InlineCodeText } from '../../atoms/InlineCodeText';
import { HandoffTimeline } from '../HandoffTimeline';
import {
  actionLabels,
  bucketBadgeVariants,
  bucketLabels,
  getDueHealth,
  primaryActionLabel,
  priorityFlagClasses,
  priorityVariants,
  statusDotClasses,
} from './workQueueConstants';

export interface WorkQueueRowProps {
  item: WorkQueueItem;
  workspaceId?: string;
  variant?: 'row' | 'hero';
  isSelected?: boolean;
  isInspected?: boolean;
  currentUserId?: string | null;
  openingItemId: string | null;
  claimingItemId: string | null;
  historyOpen: boolean;
  replyOpen: boolean;
  replyBody: string;
  isSendingReply: boolean;
  replyError: string | null;
  onOpenItem: (item: WorkQueueItem) => void | Promise<void>;
  onClaimItem?: (item: WorkQueueItem) => void | Promise<void>;
  onToggleHistory: (itemId: string) => void;
  onStartReply?: (itemId: string) => void;
  onCancelReply: () => void;
  onReplyBodyChange: (value: string) => void;
  onSendReply: (item: WorkQueueItem) => void | Promise<void>;
  onInspectItem?: (item: WorkQueueItem) => void;
}

export const WorkQueueRow: React.FC<WorkQueueRowProps> = ({
  item,
  workspaceId,
  variant = 'row',
  isSelected = false,
  isInspected = false,
  currentUserId,
  openingItemId,
  claimingItemId,
  historyOpen,
  replyOpen,
  replyBody,
  isSendingReply,
  replyError,
  onOpenItem,
  onClaimItem,
  onToggleHistory,
  onStartReply,
  onCancelReply,
  onReplyBodyChange,
  onSendReply,
  onInspectItem,
}) => {
  const isWaiting = item.bucketCode === 'waiting_on_others';
  const isAvailable = item.bucketCode === 'available_to_claim';
  const dueHealth = getDueHealth(item.dueDate);
  const statusDot = statusDotClasses[item.status] ?? 'bg-stone-400 dark:bg-stone-500';
  const flagColor = item.priority
    ? (priorityFlagClasses[item.priority] ?? 'text-stone-500 dark:text-stone-400')
    : 'text-stone-400 dark:text-stone-500';

  const containerClass =
    variant === 'hero'
      ? `rounded-2xl border border-[#B1E743]/70 border-l-4 border-l-[#B1E743] bg-white p-4 shadow-sm transition-colors dark:border-[#B1E743]/40 dark:border-l-[#B1E743] dark:bg-[#1C1A19] ${
          isSelected ? 'ring-2 ring-[#B1E743]/30' : ''
        }`
      : `border-b border-stone-100 px-4 py-3.5 transition-colors last:border-b-0 dark:border-stone-800/80 ${
          isSelected || isInspected
            ? 'bg-[#F7FCEB] shadow-[inset_3px_0_0_#B1E743] dark:bg-[#253014]/45'
            : 'bg-white hover:bg-stone-50/70 dark:bg-[#1C1A19] dark:hover:bg-stone-900/40'
        }`;

  const renderDueBadge = () => {
    if (!item.dueDate) return null;
    if (dueHealth === 'overdue') {
      return (
        <Badge variant="blocked" size="sm">
          <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
          Terlambat · {item.dueDate}
        </Badge>
      );
    }
    if (dueHealth === 'today') {
      return (
        <Badge variant="review" size="sm">
          <Calendar className="mr-1 h-3 w-3" aria-hidden="true" />
          Hari ini · {item.dueDate}
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" size="sm">
        <Calendar className="mr-1 h-3 w-3 text-stone-400 dark:text-stone-500" aria-hidden="true" />
        Tenggat {item.dueDate}
      </Badge>
    );
  };

  return (
    <div className={containerClass}>
      {variant === 'hero' && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <Badge variant={bucketBadgeVariants[item.bucketCode]} size="sm">
            {bucketLabels[item.bucketCode]}
          </Badge>
          <div className="flex flex-wrap items-center gap-1.5">
            {item.priority && (
              <Badge variant={priorityVariants[item.priority]} size="sm">
                <Flag className="mr-1 h-3 w-3" aria-hidden="true" />
                Prioritas {priorityLabel(item.priority)}
              </Badge>
            )}
            {renderDueBadge()}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-[3px] ${statusDot}`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h4
                className={`break-words font-extrabold text-stone-900 dark:text-stone-100 ${
                  variant === 'hero' ? 'text-base' : 'text-sm'
                }`}
              >
                {isAvailable ? (
                  item.title
                ) : (
                  <button
                    type="button"
                    className="text-left underline-offset-2 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] disabled:cursor-not-allowed"
                    disabled={openingItemId !== null}
                    onClick={() => void onOpenItem(item)}
                  >
                    {item.title}
                  </button>
                )}
              </h4>
            </div>

            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              {queueReasonText(item)}
            </p>

            {item.lastMessage && (
              <div className="rounded-xl border border-stone-200/80 bg-stone-50 px-3 py-2 dark:border-stone-800 dark:bg-stone-900/50">
                <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Pesan dari{' '}
                  {item.sender
                    ? item.sender.id === currentUserId
                      ? 'Anda'
                      : item.sender.name
                    : 'tim'}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-stone-800 dark:text-stone-200">
                  <InlineCodeText text={item.lastMessage.body} />
                </p>
                {onStartReply && !isWaiting && !replyOpen && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 -ml-2"
                    onClick={() => onStartReply(item.id)}
                    aria-label={`Balas pesan: ${item.title}`}
                  >
                    Balas
                  </Button>
                )}
                {onStartReply && !isWaiting && replyOpen && (
                  <div className="mt-2 space-y-2">
                    <label
                      htmlFor={`reply-${item.id}`}
                      className="sr-only"
                    >{`Balasan untuk ${item.title}`}</label>
                    <textarea
                      id={`reply-${item.id}`}
                      value={replyBody}
                      onChange={(event) => onReplyBodyChange(event.target.value)}
                      rows={2}
                      maxLength={2000}
                      autoFocus
                      placeholder="Tulis balasan"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-100"
                    />
                    {replyError && (
                      <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                        {replyError}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={isSendingReply}
                        disabled={!replyBody.trim()}
                        onClick={() => void onSendReply(item)}
                      >
                        Kirim balasan
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSendingReply}
                        onClick={onCancelReply}
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {variant === 'row' && (item.priority || item.dueDate) && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {item.priority && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${flagColor}`}
                  >
                    <Flag className="h-3 w-3" aria-hidden="true" />
                    Prioritas {priorityLabel(item.priority)}
                  </span>
                )}
                {renderDueBadge()}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 md:self-center">
          {isAvailable ? (
            <Button
              variant="primary"
              size="sm"
              className="w-full md:w-auto"
              isLoading={claimingItemId === item.id}
              disabled={!onClaimItem || (claimingItemId !== null && claimingItemId !== item.id)}
              onClick={() => void onClaimItem?.(item)}
              leftIcon={<Hand className="h-4 w-4" aria-hidden="true" />}
              aria-label={`Ambil: ${item.title}`}
            >
              Ambil
            </Button>
          ) : (
            <Button
              variant={isWaiting ? 'outline' : 'primary'}
              size="sm"
              className="w-full md:w-auto"
              isLoading={openingItemId === item.id}
              disabled={openingItemId !== null && openingItemId !== item.id}
              onClick={() => void onOpenItem(item)}
              rightIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              aria-label={
                isWaiting
                  ? `${primaryActionLabel(item)}: ${item.title}. ${item.waitingOn?.label ?? 'Menunggu orang lain'}`
                  : `${primaryActionLabel(item)}: ${item.title}. Tindakan berikutnya: ${actionLabels[item.nextAction.code] || item.nextAction.label}`
              }
            >
              {primaryActionLabel(item)}
            </Button>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2 text-xs text-stone-500 dark:border-stone-800/80 dark:text-stone-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-stone-800 dark:text-stone-200">
            {isWaiting
              ? (item.waitingOn?.label ?? 'Menunggu orang lain')
              : `Berikutnya: ${actionLabels[item.nextAction.code] || item.nextAction.label}`}
          </span>
          <span className="text-stone-300 dark:text-stone-600">•</span>
          <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {workStatusLabel(item.subjectType, item.status)}
          </span>
          {item.workState === 'blocked' && (
            <>
              <span className="text-stone-300 dark:text-stone-600">•</span>
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                Ada prasyarat
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          {workspaceId && !isAvailable && (
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={historyOpen}
              aria-label={`Riwayat serah-terima: ${item.title}`}
              onClick={() => onToggleHistory(item.id)}
            >
              {historyOpen ? 'Sembunyikan riwayat' : 'Riwayat'}
            </Button>
          )}
          {onInspectItem && (
            <Button
              variant="ghost"
              size="sm"
              className="hidden xl:inline-flex"
              aria-pressed={isInspected}
              aria-label={`Pratinjau cepat: ${item.title}`}
              leftIcon={<PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => onInspectItem(item)}
            >
              {isInspected ? 'Tutup panel' : 'Pratinjau'}
            </Button>
          )}
        </div>
      </div>

      {workspaceId && !isAvailable && historyOpen && (
        <div className="mt-2 border-t border-stone-100 pt-2 dark:border-stone-800">
          <HandoffTimeline
            workspaceId={workspaceId}
            featureTaskId={item.featureTaskId}
            currentUserId={currentUserId}
          />
        </div>
      )}
    </div>
  );
};
