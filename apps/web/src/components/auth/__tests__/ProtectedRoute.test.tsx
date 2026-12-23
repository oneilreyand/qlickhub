import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from '../ProtectedRoute';
import authReducer from '../../../store/authSlice';
import { authService, User } from '../../../lib/api/authService';

vi.mock('../../../lib/api/authService', () => ({
  authService: {
    getSession: vi.fn(),
  },
}));

const createTestStore = () => {
  return configureStore({
    reducer: {
      auth: authReducer,
    },
  });
};

describe('ProtectedRoute Security Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('renders loading spinner while checking session and does not flash protected content', () => {
    // Hang the getSession promise
    (authService.getSession as any).mockReturnValue(new Promise(() => {}));

    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/work']}>
          <Routes>
            <Route
              path="/work"
              element={
                <ProtectedRoute>
                  <div>Confidential Protected Workhub</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByLabelText('Memeriksa sesi')).toBeInTheDocument();
    expect(screen.queryByText('Confidential Protected Workhub')).not.toBeInTheDocument();
  });

  it('rejects access and redirects to /login when session fails, even if localStorage has spoofed user_role=owner', async () => {
    // Attacker injects fake credentials into localStorage
    window.localStorage.setItem('user_role', 'owner');
    window.localStorage.setItem('user_email', 'fake.admin@company.com');
    window.localStorage.setItem('user_id', 'fake-uuid-0000');

    // The API refuses the session. Trouble reaching the API is a separate case below.
    vi.mocked(authService.getSession).mockRejectedValueOnce(
      Object.assign(new Error('Session invalid'), { status: 401, code: 'UNAUTHORIZED' }),
    );

    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/work']}>
          <Routes>
            <Route
              path="/work"
              element={
                <ProtectedRoute>
                  <div>Confidential Protected Workhub</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>Login Page Redirect Target</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Login Page Redirect Target')).toBeInTheDocument();
    });

    expect(screen.queryByText('Confidential Protected Workhub')).not.toBeInTheDocument();
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(store.getState().auth.currentUser).toBeNull();
  });

  it('populates Redux on successful backend session without writing PII/role to localStorage', async () => {
    const validUser: User = {
      id: 'valid-user-123',
      email: 'engineer@company.com',
      name: 'Software Engineer',
      role: 'dev',
      avatarUrl: null,
      onboardingCompletedAt: '2026-09-01T00:00:00.000Z',
    };

    (authService.getSession as any).mockResolvedValueOnce(validUser);

    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/work']}>
          <Routes>
            <Route
              path="/work"
              element={
                <ProtectedRoute>
                  <div>Confidential Protected Workhub</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Confidential Protected Workhub')).toBeInTheDocument();
    });

    // Verify Redux in-memory state is populated
    expect(store.getState().auth.currentUser).toEqual(validUser);
    expect(store.getState().auth.isAuthenticated).toBe(true);

    // Verify localStorage has NOT been written to
    expect(window.localStorage.getItem('user_id')).toBeNull();
    expect(window.localStorage.getItem('user_email')).toBeNull();
    expect(window.localStorage.getItem('user_name')).toBeNull();
    expect(window.localStorage.getItem('user_role')).toBeNull();
    expect(window.localStorage.getItem('user_onboarding_completed_at')).toBeNull();
  });

  describe('session check (SESSION-CHECK-RESILIENCE)', () => {
    const LoginAt = () => {
      const { search, state } = useLocation();
      return <div>{`login${search} from ${(state as { from: Location }).from.pathname}`}</div>;
    };
    const renderWork = () => {
      const store = createTestStore();
      render(
        <Provider store={store}>
          <MemoryRouter initialEntries={['/work']}>
            <Routes>
              <Route
                path="/work"
                element={
                  <ProtectedRoute>
                    <div>Confidential Protected Workhub</div>
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<LoginAt />} />
            </Routes>
          </MemoryRouter>
        </Provider>,
      );
    };
    const user = { id: 'u1', email: 'a@b.test', name: 'A', role: 'dev' } as User;

    it.each([
      ['the network fails', new TypeError('Failed to fetch'), /Sambungan ke server terganggu/],
      [
        'the server has trouble',
        Object.assign(new Error('Terjadi gangguan pada layanan.'), { status: 500 }),
        /Terjadi gangguan pada layanan/,
      ],
    ])('stays on the page with a retry when %s', async (_case, failure, text) => {
      vi.mocked(authService.getSession).mockRejectedValueOnce(failure);
      renderWork();
      expect(await screen.findByText('Sesi belum bisa diperiksa')).toBeInTheDocument();
      expect(screen.getByText(text)).toBeInTheDocument();
      // Protected content stays hidden: the session was never confirmed.
      expect(screen.queryByText('Confidential Protected Workhub')).not.toBeInTheDocument();
      expect(screen.queryByText(/^login/)).not.toBeInTheDocument();

      vi.mocked(authService.getSession).mockResolvedValueOnce(user);
      fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
      expect(await screen.findByText('Confidential Protected Workhub')).toBeInTheDocument();
    });

    it.each([
      ['SESSION_EXPIRED', 'login?reason=session_expired from /work'],
      ['SESSION_OVERRIDDEN', 'login?reason=session_overridden from /work'],
      ['UNAUTHORIZED', 'login from /work'],
    ])('sends %s to the login page with the matching reason', async (code, expected) => {
      vi.mocked(authService.getSession).mockRejectedValueOnce(
        Object.assign(new Error('401'), { status: 401, code }),
      );
      renderWork();
      expect(await screen.findByText(expected)).toBeInTheDocument();
    });
  });
});
