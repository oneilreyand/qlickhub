import type { TicketDetail } from '@qlick/contracts';
import type { WorkspaceItem } from '../../lib/api/workspaceService';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TicketDetailPage } from '../TicketDetailPage';
import authReducer from '../../store/authSlice';
import uiReducer from '../../store/uiSlice';
import workspaceReducer from '../../store/workspaceSlice';

const ticketMocks = vi.hoisted(() => ({ getTicket: vi.fn() }));
vi.mock('../../lib/api/ticketService', () => ({ ticketService: ticketMocks }));
vi.mock('../../lib/api/bugService', () => ({ bugService: {} }));
vi.mock('../../lib/api/taskService', () => ({ taskService: {} }));
vi.mock('../../lib/api/workspaceService', () => ({ workspaceService: {} }));

const baseTicket: TicketDetail = {
  id: '11111111-1111-4111-8111-111111111111',
  workspaceId: '22222222-2222-4222-8222-222222222222',
  number: 1,
  title: 'Struk tidak tercetak',
  description: 'Printer kasir diam.',
  severity: 'high',
  channel: 'whatsapp',
  receivedAt: '2026-12-13T01:00:00.000Z',
  reporterName: 'Bu Sari',
  customerRef: null,
  status: 'new',
  closeReason: null,
  createdBy: { id: '33333333-3333-4333-8333-333333333333', name: 'Support' },
  linkedBugCount: 0,
  createdAt: '2026-12-13T01:00:00.000Z',
  updatedAt: '2026-12-13T01:00:00.000Z',
  events: [],
  allowedNextStatuses: [],
  linkedBugs: [],
  resolveBlockedReason: null,
};

function renderPage(role: 'qa' | 'support') {
  const store = configureStore({
    reducer: { auth: authReducer, ui: uiReducer, workspace: workspaceReducer },
    preloadedState: {
      auth: {
        currentUser: { id: 'u1', email: 'u@example.test', name: 'U', role: 'qa' },
        isAuthenticated: true,
        showOnboardingModal: false,
        status: 'succeeded' as const,
        error: null,
      },
      workspace: {
        workspaces: [{ id: 'w1', name: 'Workspace', role } as unknown as WorkspaceItem],
        activeWorkspaceId: 'w1',
        members: [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized: true,
        error: null,
      },
    },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/tickets/1']}>
        <Routes>
          <Route path="/tickets/:number" element={<TicketDetailPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('TicketDetailPage linked bugs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('offers "Jadikan bug" on an open ticket without bugs', async () => {
    ticketMocks.getTicket.mockResolvedValue(baseTicket);
    renderPage('qa');
    expect(await screen.findByText(/Jadikan bug bila keluhan ini/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Jadikan bug' })).toBeInTheDocument();
  });

  it('says the ticket is closed instead of suggesting a bug on a closed ticket', async () => {
    ticketMocks.getTicket.mockResolvedValue({
      ...baseTicket,
      status: 'closed',
      closeReason: 'Bukan keluhan nyata.',
    });
    renderPage('qa');
    expect(
      await screen.findByText('Tidak ada bug tertaut. Tiket sudah ditutup.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Jadikan bug bila/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Jadikan bug' })).not.toBeInTheDocument();
  });

  it('hides the bug actions from Support on an open ticket (AC-5.3)', async () => {
    ticketMocks.getTicket.mockResolvedValue(baseTicket);
    renderPage('support');
    expect(
      await screen.findByText('Belum ada bug. QA akan menindaklanjuti tiket ini.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Jadikan bug' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gabung ke bug' })).not.toBeInTheDocument();
  });
});
