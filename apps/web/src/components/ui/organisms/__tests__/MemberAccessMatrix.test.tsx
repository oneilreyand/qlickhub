import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { MemberAccessOverview } from '@qlick/contracts';
import { MemberAccessMatrix } from '../MemberAccessMatrix';

const WS = '40000000-0000-4000-8000-000000000000';
const person = (id: string, name: string, role: 'admin' | 'qa') => ({
  userId: id,
  name,
  email: `${name.toLowerCase()}@contoh.id`,
  avatarUrl: null,
  activation: 'active' as const,
  memberships: [
    {
      workspaceId: WS,
      role,
      specialties: [],
      joinedAt: '2026-12-01T00:00:00.000Z',
      expiresAt: null,
      expired: false,
      openWorkCount: 0,
    },
  ],
});

const overview = (actorRole: 'owner' | 'admin'): MemberAccessOverview => ({
  workspaces: [{ id: WS, name: 'Payment', actorRole, archived: false, memberCount: 3 }],
  people: [
    person('10000000-0000-4000-8000-000000000001', 'Sari', 'admin'),
    person('10000000-0000-4000-8000-000000000002', 'Tono', 'qa'),
  ],
});

const renderMatrix = (actorRole: 'owner' | 'admin') =>
  render(
    <MemberAccessMatrix
      overview={overview(actorRole)}
      filter={{ tab: 'all', query: '', role: 'all' }}
      onFilterChange={vi.fn()}
      onEditCell={vi.fn()}
      currentUserId="10000000-0000-4000-8000-000000000099"
    />,
  );

describe('MemberAccessMatrix owner-only Admin (AUTH-018)', () => {
  it('shows another Admin read-only to an actor who is only Admin', () => {
    renderMatrix('admin');
    expect(screen.queryByRole('button', { name: /^Ubah akses Sari di Payment/ })).toBeNull();
    expect(screen.getByTitle('Hanya Owner Workspace yang bisa mengubah Admin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Ubah akses Tono di Payment/ })).toBeInTheDocument();
    expect(screen.getByText(/Admin hanya bisa diubah oleh Owner Workspace/)).toBeInTheDocument();
  });

  it('keeps the Admin cell editable for the Owner', () => {
    renderMatrix('owner');
    expect(screen.getByRole('button', { name: /^Ubah akses Sari di Payment/ })).toBeInTheDocument();
    expect(screen.queryByText(/Admin hanya bisa diubah oleh Owner Workspace/)).toBeNull();
  });
});
