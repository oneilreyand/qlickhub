import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Tabs } from './Tabs';

const ScopeHint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="text-[11px] font-medium opacity-70">{children}</span>
);

export interface BugTicketNavTabsProps {
  active: 'bugs' | 'tickets';
  /** Tab "Tiket user" only appears for roles that may read user tickets (ADR-049). */
  showTickets: boolean;
}

/**
 * One "Bug & Tiket" menu covers two pages: the cross-workspace Bug list and the user tickets of
 * the active Workspace. This switch moves between them; it renders nothing when only one applies.
 */
export const BugTicketNavTabs: React.FC<BugTicketNavTabsProps> = ({ active, showTickets }) => {
  const navigate = useNavigate();
  if (!showTickets) return null;

  return (
    <Tabs
      variant="pills"
      ariaLabel="Bagian Bug & Tiket"
      activeTabId={active}
      tabs={[
        { id: 'bugs', label: 'Bug', badge: <ScopeHint>semua workspace</ScopeHint> },
        { id: 'tickets', label: 'Tiket user', badge: <ScopeHint>workspace ini</ScopeHint> },
      ]}
      onChange={(id) => {
        if (id !== active) navigate(id === 'tickets' ? '/tickets' : '/bugs');
      }}
    />
  );
};
