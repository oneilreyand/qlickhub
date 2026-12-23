import React from 'react';
import { LEADER_LOAD_LEVEL_LABEL, type LeaderLoadLevel } from '@qlick/contracts';
import { Badge, type BadgeProps } from '../../atoms/Badge';

const VARIANT: Record<LeaderLoadLevel, BadgeProps['variant']> = {
  needs_help: 'blocked',
  full: 'review',
  safe: 'passed',
  on_leave: 'neutral',
};

/** ROLE-WORKLOAD AC-2.1: the label is text; the colour only repeats it. */
export const LoadStatusChip: React.FC<{ level: LeaderLoadLevel }> = ({ level }) => (
  <Badge variant={VARIANT[level]} size="sm">
    {LEADER_LOAD_LEVEL_LABEL[level]}
  </Badge>
);
