import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BugTicketNavTabs } from '../BugTicketNavTabs';

function renderAt(path: string, showTickets: boolean) {
  const active = path === '/tickets' ? 'tickets' : 'bugs';
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/bugs"
          element={
            <>
              <h1>Halaman bug</h1>
              <BugTicketNavTabs active={active} showTickets={showTickets} />
            </>
          }
        />
        <Route
          path="/tickets"
          element={
            <>
              <h1>Halaman tiket</h1>
              <BugTicketNavTabs active={active} showTickets={showTickets} />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('BugTicketNavTabs', () => {
  it('moves between the Bug list and user tickets', () => {
    renderAt('/bugs', true);
    expect(screen.getByRole('tab', { name: /^Bug/ })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: /Tiket user/ }));
    expect(screen.getByRole('heading', { name: 'Halaman tiket' })).toBeInTheDocument();
  });

  it('renders nothing for roles that cannot read user tickets', () => {
    renderAt('/bugs', false);
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});
