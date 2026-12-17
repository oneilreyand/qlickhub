import { describe, expect, it } from 'vitest';
import {
  bugSeverityLabel,
  deliveryAreaLabel,
  humanizeEnum,
  priorityLabel,
  taskStatusLabel,
  workStatusLabel,
} from '../workLabels';

describe('workLabels (UXP-4b)', () => {
  it('maps known enums to Indonesian labels', () => {
    expect(taskStatusLabel('in_progress')).toBe('Sedang Dikerjakan');
    expect(priorityLabel('urgent')).toBe('Mendesak');
    expect(deliveryAreaLabel('qa')).toBe('QA');
    expect(bugSeverityLabel('critical')).toBe('Critical');
    expect(bugSeverityLabel('high')).toBe('Major');
    expect(bugSeverityLabel('medium')).toBe('Minor');
    expect(bugSeverityLabel('low')).toBe('Trivial');
    expect(workStatusLabel('bug', 'needs_triage')).toBe('Perlu Triase');
    expect(workStatusLabel('subtask', 'done')).toBe('Selesai');
  });

  it('humanizes an unknown value instead of printing it raw', () => {
    expect(humanizeEnum('waiting_on_vendor')).toBe('Waiting on vendor');
    expect(taskStatusLabel('waiting_on_vendor')).not.toContain('_');
    expect(taskStatusLabel(null)).toBe('');
  });
});
