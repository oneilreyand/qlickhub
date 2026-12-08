import React from 'react';
import { AlertCircle, CheckCircle2, Clock3, Inbox, RotateCcw, Wrench, XCircle } from 'lucide-react';
import type { BugStatus } from '@qlick/contracts';
import { Badge } from '../atoms/Badge';
import { BUG_STATUS_LABELS } from '../../../lib/utils/bugLabels';

const statusPresentation: Record<
  BugStatus,
  {
    variant: 'blocked' | 'brand' | 'review' | 'passed' | 'neutral';
    icon: React.ReactNode;
  }
> = {
  needs_triage: {
    variant: 'review',
    icon: <Inbox className="h-3 w-3" aria-hidden="true" />,
  },
  open: {
    variant: 'blocked',
    icon: <AlertCircle className="h-3 w-3" aria-hidden="true" />,
  },
  in_progress: {
    variant: 'brand',
    icon: <Clock3 className="h-3 w-3" aria-hidden="true" />,
  },
  resolved: {
    variant: 'review',
    icon: <Wrench className="h-3 w-3" aria-hidden="true" />,
  },
  verified: {
    variant: 'passed',
    icon: <CheckCircle2 className="h-3 w-3" aria-hidden="true" />,
  },
  reopened: {
    variant: 'blocked',
    icon: <RotateCcw className="h-3 w-3" aria-hidden="true" />,
  },
  rejected: {
    variant: 'neutral',
    icon: <XCircle className="h-3 w-3" aria-hidden="true" />,
  },
};

export const BugStatusBadge: React.FC<{ status: BugStatus }> = ({ status }) => {
  const presentation = statusPresentation[status];
  return (
    <Badge variant={presentation.variant} size="sm" icon={presentation.icon}>
      {BUG_STATUS_LABELS[status]}
    </Badge>
  );
};
