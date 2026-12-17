import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BugTriagePanel } from '../BugTriagePanel';

const base = {
  source: 'dev_finding' as const,
  estimatedSeverity: 'low' as const,
  developers: [{ id: '00000000-0000-4000-8000-0000000000d1', label: 'Dimas' }],
  requirements: [{ id: '00000000-0000-4000-8000-0000000000e1', label: 'REQ-1 · Total' }],
  duplicateCandidates: [{ id: '00000000-0000-4000-8000-0000000000b9', label: 'Bug asal' }],
  isBusy: false,
  onSubmit: vi.fn(),
};

describe('BugTriagePanel (BUG-SOURCES BI-P2)', () => {
  it('accepts with final severity, Developer and Requirement (AC-3.1)', () => {
    const onSubmit = vi.fn();
    render(<BugTriagePanel {...base} onSubmit={onSubmit} />);
    expect(screen.getByText(/Temuan Developer/)).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Terima & tugaskan' });
    expect(screen.getByLabelText('Severity akhir')).toHaveValue('low');
    fireEvent.change(screen.getByLabelText('Severity akhir'), { target: { value: 'high' } });
    fireEvent.change(screen.getByLabelText('Developer'), {
      target: { value: base.developers[0].id },
    });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Requirement'), {
      target: { value: base.requirements[0].id },
    });
    expect(submit).toBeDisabled();
    // QA-012: no default scope — QA must choose before accepting.
    fireEvent.change(screen.getByLabelText('Scope rilis'), { target: { value: 'out_of_scope' } });
    fireEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledWith({
      outcome: 'accept',
      severity: 'high',
      scope: 'out_of_scope',
      assigneeId: base.developers[0].id,
      requirementId: base.requirements[0].id,
    });
  });

  it('lets a production Bug be accepted without a Requirement', () => {
    const onSubmit = vi.fn();
    render(<BugTriagePanel {...base} source="production" onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Developer'), {
      target: { value: base.developers[0].id },
    });
    expect(screen.getByLabelText('Requirement (opsional)')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Scope rilis'), { target: { value: 'in_scope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Terima & tugaskan' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'accept', requirementId: null }),
    );
  });

  it('rejects as duplicate or not a bug with a required reason (AC-3.2)', () => {
    const onSubmit = vi.fn();
    render(<BugTriagePanel {...base} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Duplikat' }));
    const reject = screen.getByRole('button', { name: 'Tolak bug' });
    expect(reject).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Duplikat dari'), {
      target: { value: base.duplicateCandidates[0].id },
    });
    fireEvent.click(reject);
    expect(onSubmit).toHaveBeenLastCalledWith({
      outcome: 'duplicate',
      duplicateOfBugId: base.duplicateCandidates[0].id,
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Bukan bug' }));
    expect(screen.getByRole('button', { name: 'Tolak bug' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Alasan'), { target: { value: '  Sesuai PRD ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tolak bug' }));
    expect(onSubmit).toHaveBeenLastCalledWith({ outcome: 'not_a_bug', note: 'Sesuai PRD' });
  });

  it('shows the API error', () => {
    render(<BugTriagePanel {...base} error="Requirement is not scoped to this Feature." />);
    expect(screen.getByText('Requirement is not scoped to this Feature.')).toBeInTheDocument();
  });
});
