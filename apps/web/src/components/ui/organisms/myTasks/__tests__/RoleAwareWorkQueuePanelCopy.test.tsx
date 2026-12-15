import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { WorkQueueItem } from '@qlick/contracts';
import { RoleAwareWorkQueuePanel } from '../RoleAwareWorkQueuePanel';
import { queueReasonText } from '../../../../../lib/utils/queueReason';
import { createRoleAwareWorkQueueFixture } from '../../../../../test/workQueueFixture';

vi.mock('../../../../../lib/api/workQueueService', () => ({
  workQueueService: { getFeatureHandoffs: vi.fn() },
}));

const note = 'Validasi `POST /checkout` masih menerima total negatif.';

function stateWithRevision() {
  const queue = createRoleAwareWorkQueueFixture('developer');
  const revision: WorkQueueItem = {
    id: 'dev_blocked_work:subtask:70000000-0000-4000-8000-000000000002',
    bucketCode: 'dev_blocked_work',
    subjectType: 'subtask',
    subjectId: '70000000-0000-4000-8000-000000000002',
    featureTaskId: '20000000-0000-4000-8000-000000000001',
    title: 'Checkout validation',
    reason: `Perbaikan diminta: ${note}`,
    nextAction: { code: 'address_review_feedback', label: 'Address Review Feedback' },
    status: 'changes_requested',
    workState: 'actionable',
    priority: 'high',
    dueDate: null,
    sourceUpdatedAt: '2026-11-03T02:00:00.000Z',
    lastMessage: {
      id: null,
      threadRootId: null,
      body: note,
      kind: 'review_feedback',
      createdAt: '2026-11-03T02:00:00.000Z',
    },
  };
  queue.buckets.push({ code: 'dev_blocked_work', label: 'Blocked', total: 1, items: [revision] });
  return { queue, isLoading: false, error: null, permissionDenied: false };
}

describe('RoleAwareWorkQueuePanel readable copy (UXP-4b)', () => {
  it('labels the primary button with the next action verb instead of "Buka pekerjaan" (F6)', () => {
    render(
      <RoleAwareWorkQueuePanel
        state={stateWithRevision()}
        onRefresh={vi.fn()}
        onOpenItem={vi.fn()}
      />,
    );
    expect(
      screen.getAllByRole('button', { name: /^Tindak Lanjuti Masukan Review:/ }),
    ).not.toHaveLength(0);
    expect(screen.getAllByRole('button', { name: /^Mulai Perbaikan Bug:/ })).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^Buka pekerjaan/ })).not.toBeInTheDocument();
  });

  it('prints the revision note once and renders inline code as a chip (F21)', () => {
    const { container } = render(
      <RoleAwareWorkQueuePanel
        state={stateWithRevision()}
        onRefresh={vi.fn()}
        onOpenItem={vi.fn()}
      />,
    );
    expect(screen.getAllByText('Perbaikan diminta; lihat catatan di bawah.')).not.toHaveLength(0);
    expect(screen.queryByText(/Perbaikan diminta: Validasi/)).not.toBeInTheDocument();
    const chips = [...container.querySelectorAll('code')].map((node) => node.textContent);
    expect(chips).toContain('POST /checkout');
    expect(container.textContent).not.toContain('`POST /checkout`');
  });

  it('shows Indonesian status and priority labels, never raw enum values (F5)', () => {
    const { container } = render(
      <RoleAwareWorkQueuePanel
        state={stateWithRevision()}
        onRefresh={vi.fn()}
        onOpenItem={vi.fn()}
      />,
    );
    expect(screen.getAllByText('Perlu Perbaikan').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Terbuka').length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/changes_requested|in_progress|changes requested/);
  });

  it('keeps a reason that differs from the message', () => {
    expect(
      queueReasonText({
        reason: 'Perbaikan diminta: catatan lama',
        lastMessage: {
          id: null,
          threadRootId: null,
          body: 'pesan baru',
          kind: null,
          createdAt: '2026-11-03T02:00:00.000Z',
        },
      }),
    ).toBe('Perbaikan diminta: catatan lama');
  });
});
