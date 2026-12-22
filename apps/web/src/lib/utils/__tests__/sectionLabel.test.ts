import { describe, expect, it } from 'vitest';
import { getBackLabel, getSectionLabel } from '../sectionLabel';

describe('sectionLabel', () => {
  it('names Laporan Saya on the back button when the work page was opened from there', () => {
    expect(getBackLabel('/my-report', 'Tugas Saya')).toBe('Laporan Saya');
    expect(getBackLabel('/my-tasks?bucket=x', 'Tugas Saya')).toBe('Tugas Saya');
    expect(getBackLabel('/work?tab=tasks', 'Task Hub')).toBe('Task Hub');
    expect(getSectionLabel('/my-report', '')).toBe('Laporan Saya');
  });
});
