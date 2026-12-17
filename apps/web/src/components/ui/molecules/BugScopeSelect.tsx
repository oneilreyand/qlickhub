import React from 'react';
import { BugScopeSchema, type BugScope } from '@qlick/contracts';
import { Select } from '../atoms/Select';
import { BUG_SCOPE_LABELS } from '../../../lib/utils/bugLabels';

export interface BugScopeSelectProps {
  id: string;
  value: BugScope | '';
  onChange: (value: BugScope | '') => void;
  disabled?: boolean;
  label?: string;
  error?: string;
}

/**
 * QA-012 (QA-KPI-DATA): every Bug QA records is marked in or out of the release scope. There is
 * deliberately no default — QA chooses, and an out-of-scope Bug is still recorded.
 */
export const BugScopeSelect: React.FC<BugScopeSelectProps> = ({
  id,
  value,
  onChange,
  disabled,
  label = 'Scope rilis',
  error,
}) => (
  <Select
    id={id}
    label={label}
    value={value}
    disabled={disabled}
    error={error}
    aria-label={label ? undefined : 'Scope rilis'}
    onChange={(event) => onChange(event.target.value as BugScope | '')}
  >
    <option value="">Pilih scope</option>
    {BugScopeSchema.options.map((scope) => (
      <option key={scope} value={scope}>
        {BUG_SCOPE_LABELS[scope]}
      </option>
    ))}
  </Select>
);
