import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TaskActivity } from '@qlick/contracts';
import { FeatureContextRail } from '../FeatureContextRail';

const activities: TaskActivity[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    workspaceId: '10000000-0000-4000-8000-000000000002',
    taskId: '10000000-0000-4000-8000-000000000003',
    actorId: '10000000-0000-4000-8000-000000000004',
    actorName: 'Reyand PO',
    action: 'priority_changed',
    createdAt: '2026-10-05T10:30:00.000Z',
  },
];

describe('FeatureContextRail', () => {
  it('switches cleanly between Rilis & Gate, Diskusi, and Aktivitas & Bug tabs', () => {
    const onOpenFullActivity = vi.fn();
    render(
      <FeatureContextRail
        stageRail={<aside aria-label="Cakupan requirement">Isi stage</aside>}
        releasePanel={<div data-testid="release-slot">Keputusan rilis</div>}
        discussionSlot={<div data-testid="discussion-slot">Thread diskusi</div>}
        bugRail={<aside aria-label="Bug Feature">1 Bug</aside>}
        activities={activities}
        commentCount={4}
        unreadCommentCount={2}
        activeBugCount={1}
        onOpenFullActivity={onOpenFullActivity}
      />,
    );

    // Default tab: Rilis & Gate
    expect(screen.getByRole('tab', { name: /Rilis & Gate/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Isi stage')).toBeInTheDocument();
    expect(screen.getByTestId('release-slot')).toBeInTheDocument();
    expect(screen.queryByTestId('discussion-slot')).not.toBeInTheDocument();

    // Switch to Diskusi
    fireEvent.click(screen.getByRole('tab', { name: /Diskusi \(4\)/ }));
    expect(screen.getByTestId('discussion-slot')).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();

    // Switch to Aktivitas & Bug
    fireEvent.click(screen.getByRole('tab', { name: /Aktivitas & Bug/ }));
    expect(screen.getByRole('complementary', { name: 'Bug Feature' })).toBeInTheDocument();
    expect(screen.getByText(/Reyand PO · mengubah prioritas/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lihat semua' }));
    expect(onOpenFullActivity).toHaveBeenCalledTimes(1);
  });

  it('auto-focuses Rilis & Gate when focusRelease or requestedTab requests it', () => {
    const { rerender } = render(
      <FeatureContextRail
        releasePanel={<div data-testid="release-slot">Keputusan rilis</div>}
        discussionSlot={<div data-testid="discussion-slot">Thread diskusi</div>}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: /Diskusi/ }));
    expect(screen.getByTestId('discussion-slot')).toBeInTheDocument();

    rerender(
      <FeatureContextRail
        releasePanel={<div data-testid="release-slot">Keputusan rilis</div>}
        discussionSlot={<div data-testid="discussion-slot">Thread diskusi</div>}
        focusRelease
      />,
    );
    expect(screen.getByTestId('release-slot')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Diskusi/ }));
    rerender(
      <FeatureContextRail
        releasePanel={<div data-testid="release-slot">Keputusan rilis</div>}
        discussionSlot={<div data-testid="discussion-slot">Thread diskusi</div>}
        requestedTab={{ tab: 'rilis', seq: 1 }}
      />,
    );
    expect(screen.getByTestId('release-slot')).toBeInTheDocument();
  });

  it('handles loading, error, and empty activity states cleanly', () => {
    const { rerender } = render(<FeatureContextRail isLoadingActivity />);
    fireEvent.click(screen.getByRole('tab', { name: /Aktivitas & Bug/ }));
    expect(screen.getByLabelText('Memuat aktivitas')).toBeInTheDocument();

    rerender(<FeatureContextRail activityError="Gagal memuat aktivitas" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Gagal memuat aktivitas');

    rerender(<FeatureContextRail activities={[]} />);
    expect(screen.getByText('Belum ada aktivitas tercatat.')).toBeInTheDocument();
  });
});
