import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BugHubItemSchema, type BugHubItem } from '@qlick/contracts';
import { BugHubList } from '../BugHubList';

const WS = '00000000-0000-4000-8000-000000000001';
// Contract-valid factory (fixture), parsed like an API response.
const item = (overrides: Record<string, unknown> = {}): BugHubItem =>
  BugHubItemSchema.parse({
    id: '00000000-0000-4000-8000-0000000000b1',
    workspaceId: WS,
    featureTaskId: '00000000-0000-4000-8000-000000000002',
    requirementId: null,
    environment: 'production',
    assigneeId: null,
    title: 'Login gagal',
    severity: 'critical',
    status: 'needs_triage',
    source: 'production',
    reproductionDetails: 'Masuk dengan akun baru.',
    resolutionNotes: null,
    createdBy: '00000000-0000-4000-8000-000000000003',
    resolvedAt: null,
    verifiedAt: null,
    createdAt: '2026-12-08T05:00:00.000Z',
    updatedAt: '2026-12-08T05:00:00.000Z',
    featureTask: { id: '00000000-0000-4000-8000-000000000002', title: 'Login' },
    requirement: null,
    assignee: null,
    workspace: { id: WS, name: 'Assist' },
    ...overrides,
  });

const base = {
  isLoading: false,
  error: null,
  emptyTitle: 'Tidak ada bug yang perlu triase',
  emptyDescription: 'Kosong',
  showWorkspace: true,
  triageWorkspaceIds: [WS],
  now: new Date('2026-12-08T10:00:00.000Z'),
  onRetry: vi.fn(),
  onOpen: vi.fn(),
};

describe('BugHubList (BUG-SOURCES BI-P3)', () => {
  it('shows source, severity, Feature, assignee, age and a triage action (AC-4.1)', () => {
    const onOpen = vi.fn();
    render(<BugHubList {...base} bugs={[item()]} onOpen={onOpen} />);
    const row = screen.getByRole('button', { name: 'Login gagal — triase' });
    expect(row).toHaveTextContent('Production');
    expect(row).toHaveTextContent('Critical?');
    expect(row).toHaveTextContent('Login');
    expect(row).toHaveTextContent('Belum ditugaskan');
    expect(row).toHaveTextContent('5 j');
    expect(row).toHaveTextContent('Assist');
    expect(row).toHaveTextContent('Triase →');
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: item().id }));
  });

  it('only offers triage where the viewer may triage', () => {
    render(<BugHubList {...base} bugs={[item()]} triageWorkspaceIds={[]} />);
    expect(screen.getByRole('button', { name: 'Login gagal — buka' })).toHaveTextContent('Buka →');
  });

  it('shows loading, empty and error states', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<BugHubList {...base} bugs={null} isLoading />);
    expect(screen.getByLabelText('Memuat daftar bug')).toBeInTheDocument();
    rerender(<BugHubList {...base} bugs={[]} />);
    expect(screen.getByText('Tidak ada bug yang perlu triase')).toBeInTheDocument();
    rerender(<BugHubList {...base} bugs={null} error="Server down" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
