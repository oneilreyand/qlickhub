import { describe, expect, it } from 'vitest';
import {
  canReadUserTickets,
  isManagerRole,
  managesAnyWorkspace,
  normalizeRole,
  showsMyReport,
} from '../navAccess';

describe('navAccess', () => {
  it('reads role or myRole in lower case', () => {
    expect(normalizeRole({ role: 'OWNER' })).toBe('owner');
    expect(normalizeRole({ myRole: 'qa' })).toBe('qa');
    expect(normalizeRole(undefined)).toBe('');
  });

  it('treats only Owner and Admin as managers', () => {
    expect(isManagerRole('owner')).toBe(true);
    expect(isManagerRole('admin')).toBe(true);
    expect(isManagerRole('po')).toBe(false);
  });

  it('finds a managed workspace anywhere in the list', () => {
    expect(managesAnyWorkspace([{ role: 'dev' }, { role: 'admin' }])).toBe(true);
    expect(managesAnyWorkspace([{ role: 'dev' }, { role: 'po' }])).toBe(false);
  });

  it('limits user tickets to Owner, Admin, QA, and Support', () => {
    expect(['owner', 'admin', 'qa', 'support'].every(canReadUserTickets)).toBe(true);
    expect(canReadUserTickets('po')).toBe(false);
    expect(canReadUserTickets('dev')).toBe(false);
  });

  it('shows Laporan Saya for own work or a working role, never for managing alone', () => {
    expect(showsMyReport([{ role: 'owner' }, { role: 'admin' }, { role: 'support' }])).toBe(false);
    expect(showsMyReport([{ role: 'owner', hasOpenSubtasks: true }])).toBe(true);
    expect(showsMyReport([{ role: 'owner' }, { myRole: 'po' }])).toBe(true);
    // The report leaves archived Workspaces out, so they do not bring the menu back.
    expect(showsMyReport([{ role: 'owner' }, { role: 'dev', archivedAt: '2026-12-01' }])).toBe(
      false,
    );
  });
});
