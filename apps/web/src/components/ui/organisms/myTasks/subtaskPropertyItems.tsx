import { Calendar, Flag, Layers, ListChecks, User } from 'lucide-react';
import type { TaskPriority } from '@qlick/contracts';
import { Avatar } from '../../atoms/Avatar';
import { Badge, type BadgeProps } from '../../atoms/Badge';
import type { ClickUpPropertyItem } from '../taskDetail/ClickUpPropertiesGrid';
import {
  TASK_PRIORITY_BADGE_VARIANT,
  TASK_PRIORITY_LABELS,
} from '../../../../lib/utils/featureDisplay';

export interface SubtaskBasePropertyParams {
  statusLabel: string;
  statusVariant: BadgeProps['variant'];
  assigneeLabel: string;
  assigneeName: string | null | undefined;
  scheduleRange: string | null | undefined;
  priority: TaskPriority;
  priorityEmptyWhenMissing?: boolean;
  area: string | null | undefined;
}

/** Shared core metadata rows for subtask execution workspaces (`QaSubtaskWorkView` & `SubtaskWorkView`). */
export function buildSubtaskBasePropertyItems({
  statusLabel,
  statusVariant,
  assigneeLabel,
  assigneeName,
  scheduleRange,
  priority,
  priorityEmptyWhenMissing = false,
  area,
}: SubtaskBasePropertyParams): ClickUpPropertyItem[] {
  return [
    {
      id: 'status',
      label: 'Status',
      icon: <ListChecks className="h-3.5 w-3.5" />,
      value: (
        <Badge variant={statusVariant} size="sm">
          {statusLabel}
        </Badge>
      ),
      isEmpty: false,
    },
    {
      id: 'assignee',
      label: assigneeLabel,
      icon: <User className="h-3.5 w-3.5" />,
      value: assigneeName ? (
        <span className="inline-flex items-center gap-2">
          <Avatar name={assigneeName} size="xs" />
          <span className="truncate font-medium">{assigneeName}</span>
        </span>
      ) : (
        'Belum ditugaskan'
      ),
      isEmpty: !assigneeName,
    },
    {
      id: 'schedule',
      label: 'Jadwal',
      icon: <Calendar className="h-3.5 w-3.5" />,
      value: scheduleRange || 'Belum dijadwalkan',
      isEmpty: !scheduleRange,
    },
    {
      id: 'priority',
      label: 'Prioritas',
      icon: <Flag className="h-3.5 w-3.5" />,
      value: (
        <Badge variant={TASK_PRIORITY_BADGE_VARIANT[priority] ?? 'neutral'} size="sm">
          {TASK_PRIORITY_LABELS[priority] ?? priority}
        </Badge>
      ),
      isEmpty: priorityEmptyWhenMissing ? !priority : false,
    },
    {
      id: 'area',
      label: 'Area',
      icon: <Layers className="h-3.5 w-3.5" />,
      value: <span className="font-bold">{area || '—'}</span>,
      isEmpty: !area || area === '—',
    },
  ];
}
