import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BugWithContextSchema, type BugWithContext } from '@qlick/contracts';
import { ReportBugPanel } from '../ReportBugPanel';

// Contract-valid factory (fixture): parsed through the shared schema like an API response.
const finding = (overrides: Partial<BugWithContext> = {}): BugWithContext =>
  BugWithContextSchema.parse({
    id: '00000000-0000-4000-8000-0000000000b1',
    workspaceId: '00000000-0000-4000-8000-000000000001',
    featureTaskId: '00000000-0000-4000-8000-000000000002',
    requirementId: null,
    environment: 'development',
    assigneeId: null,
    title: 'Nominal refund dibulatkan',
    severity: 'high',
    status: 'needs_triage',
    source: 'dev_finding',
    reproductionDetails: 'Refund Rp 10.500 lalu buka struk.',
    resolutionNotes: null,
    createdBy: '00000000-0000-4000-8000-000000000003',
    resolvedAt: null,
    verifiedAt: null,
    createdAt: '2026-12-08T02:00:00.000Z',
    updatedAt: '2026-12-08T02:00:00.000Z',
    featureTask: { id: '00000000-0000-4000-8000-000000000002', title: 'Refund' },
    requirement: null,
    assignee: null,
    ...overrides,
  });

const base = {
  featureTitle: 'Refund',
  findings: [] as BugWithContext[],
  isLoading: false,
  error: null,
  isSaving: false,
  onRetry: vi.fn(),
  onSubmit: vi.fn(),
  onOpenBug: vi.fn(),
};

describe('ReportBugPanel (BUG-SOURCES BI-P1)', () => {
  it('asks only for title, reproduction steps, environment and estimated severity (AC-4.2)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ReportBugPanel {...base} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: /Catat bug/ }));
    const form = screen.getByRole('form', { name: 'Catat bug' });
    expect(form).toHaveTextContent('Feature: Refund');
    const submit = screen.getByRole('button', { name: 'Kirim ke triase' });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Judul'), { target: { value: '  Refund salah  ' } });
    fireEvent.change(screen.getByLabelText('Langkah reproduksi'), {
      target: { value: 'Refund Rp 10.500' },
    });
    fireEvent.change(screen.getByLabelText('Environment'), { target: { value: 'staging' } });
    fireEvent.change(screen.getByLabelText('Perkiraan severity'), {
      target: { value: 'critical' },
    });
    expect(screen.queryByLabelText(/Requirement/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Assignee|Developer/)).not.toBeInTheDocument();

    fireEvent.click(submit);
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        title: 'Refund salah',
        reproductionDetails: 'Refund Rp 10.500',
        environment: 'staging',
        severity: 'critical',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Catat bug' })).not.toBeInTheDocument(),
    );
  });

  it('keeps the form open when saving fails', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    render(<ReportBugPanel {...base} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: /Catat bug/ }));
    fireEvent.change(screen.getByLabelText('Judul'), { target: { value: 'Refund salah' } });
    fireEvent.change(screen.getByLabelText('Langkah reproduksi'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim ke triase' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(screen.getByRole('form', { name: 'Catat bug' })).toBeInTheDocument();
  });

  it('lists logged findings with the Perlu Triase status and opens them', () => {
    const onOpenBug = vi.fn();
    render(<ReportBugPanel {...base} findings={[finding()]} onOpenBug={onOpenBug} />);
    expect(screen.getByText('Temuan bug saya (1)')).toBeInTheDocument();
    expect(screen.getByText('Perlu Triase')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Nominal refund dibulatkan/ }));
    expect(onOpenBug).toHaveBeenCalledWith('00000000-0000-4000-8000-0000000000b1');
  });

  it('shows loading, empty and error states', () => {
    const { rerender } = render(<ReportBugPanel {...base} findings={null} isLoading />);
    expect(screen.getByText(/Memuat temuan/)).toBeInTheDocument();

    rerender(<ReportBugPanel {...base} />);
    expect(screen.getByText(/Belum ada bug yang kamu catat/)).toBeInTheDocument();

    const onRetry = vi.fn();
    rerender(<ReportBugPanel {...base} findings={null} error="Server down" onRetry={onRetry} />);
    expect(screen.getByText('Server down')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
