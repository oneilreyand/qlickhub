import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { LeaderHubPage } from '../LeaderHubPage';
import { leaderService } from '../../lib/api/leaderService';

vi.mock('../../lib/api/leaderService', () => ({
  leaderService: {
    getWorkspaces: vi.fn(),
    getWorkload: vi.fn(),
    getQuality: vi.fn(),
    getTeamReport: vi.fn(),
  },
}));

vi.mock('../../features/leader', () => ({
  LeaderSummaryTab: (props: any) => (
    <div data-testid="mock-leader-summary">
      Summary View - Workspaces: {props.workspaceIds ? props.workspaceIds.join(',') : 'all'} - Week:{' '}
      {props.week}
    </div>
  ),
  LeaderBlockersTab: () => <div data-testid="mock-leader-blockers" />,
  LeaderWorkloadTab: (props: any) => (
    <div data-testid="mock-leader-timeline">
      Timeline View - Workspaces: {props.workspaceIds ? props.workspaceIds.join(',') : 'all'}
    </div>
  ),
  LeaderQualityTab: (props: any) => (
    <div data-testid="mock-leader-quality">
      Quality View - Workspaces: {props.workspaceIds ? props.workspaceIds.join(',') : 'all'}
    </div>
  ),
  LeaderTeamReportTab: (props: any) => (
    <div data-testid="mock-leader-team-report">
      Team Report - Workspaces: {props.workspaceIds ? props.workspaceIds.join(',') : 'all'}
    </div>
  ),
}));

describe('LeaderHubPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders restricted message if user leads zero workspaces', async () => {
    vi.mocked(leaderService.getWorkspaces).mockResolvedValueOnce({
      workspaces: [],
    });

    render(
      <MemoryRouter initialEntries={['/leader-hub']}>
        <LeaderHubPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Akses Leader Hub Terbatas')).toBeInTheDocument();
    });
  });

  test('renders the Leader Hub dashboard when user has led workspaces', async () => {
    vi.mocked(leaderService.getWorkspaces).mockResolvedValueOnce({
      workspaces: [
        {
          id: '11111111-1111-4111-a111-111111111111',
          name: 'Workspace Alpha',
          role: 'owner',
          memberCount: 5,
          activeFeatureCount: 3,
          completedFeatureCount: 8,
          openBugCount: 2,
        },
        {
          id: '22222222-2222-4222-a222-222222222222',
          name: 'Workspace Beta',
          role: 'admin',
          memberCount: 4,
          activeFeatureCount: 2,
          completedFeatureCount: 4,
          openBugCount: 1,
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/leader-hub']}>
        <LeaderHubPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Leader Hub' })).toBeInTheDocument();
    });

    expect(screen.getByText(/2 workspace dipimpin/)).toBeInTheDocument();
    const workspaceFilter = screen.getByRole('combobox', { name: 'Filter workspace' });
    expect(
      Array.from((workspaceFilter as HTMLSelectElement).options).map((option) => option.text),
    ).toEqual(['Semua workspace', 'Workspace Alpha', 'Workspace Beta']);
    // AC-2.2: the period filter belongs to Ikhtisar only.
    expect(screen.getByRole('combobox', { name: 'Periode' })).toBeInTheDocument();

    // Default tab is Ringkasan (LEADER-PIPELINE-HUB P2)
    expect(screen.getByTestId('mock-leader-summary')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Beban kerja'));
    expect(screen.getByTestId('mock-leader-timeline')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Periode' })).toBeNull();

    fireEvent.click(screen.getByText('Hambatan'));
    expect(screen.getByTestId('mock-leader-blockers')).toBeInTheDocument();

    // Click on Quality tab
    const qualityTabButton = screen.getByText(/Alur & Kualitas/i);
    fireEvent.click(qualityTabButton);
    expect(screen.getByTestId('mock-leader-quality')).toBeInTheDocument();

    // Click on Laporan tim tab
    const digestTabButton = screen.getByText('Laporan tim');
    fireEvent.click(digestTabButton);
    expect(screen.getByTestId('mock-leader-team-report')).toBeInTheDocument();
  });

  test('filters by workspace and week (AC-2.2)', async () => {
    vi.mocked(leaderService.getWorkspaces).mockResolvedValueOnce({
      workspaces: [
        {
          id: '11111111-1111-4111-a111-111111111111',
          name: 'Workspace Alpha',
          role: 'owner',
          memberCount: 5,
          activeFeatureCount: 3,
          completedFeatureCount: 8,
          openBugCount: 2,
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/leader-hub']}>
        <LeaderHubPage />
      </MemoryRouter>,
    );

    const workspaceFilter = await screen.findByRole('combobox', { name: 'Filter workspace' });

    fireEvent.change(workspaceFilter, {
      target: { value: '11111111-1111-4111-a111-111111111111' },
    });
    expect(screen.getByTestId('mock-leader-summary')).toHaveTextContent(
      'Workspaces: 11111111-1111-4111-a111-111111111111 - Week: current',
    );

    fireEvent.change(screen.getByRole('combobox', { name: 'Periode' }), {
      target: { value: 'previous' },
    });
    expect(screen.getByTestId('mock-leader-summary')).toHaveTextContent('Week: previous');

    fireEvent.change(workspaceFilter, { target: { value: 'all' } });
    expect(screen.getByTestId('mock-leader-summary')).toHaveTextContent('Workspaces: all');
  });
});
