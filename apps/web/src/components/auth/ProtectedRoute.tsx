import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { ApiClientError } from '../../lib/api/apiClient';
import { authService } from '../../lib/api/authService';
import { loginPathFor } from '../../lib/utils/loginPath';
import { useAppDispatch } from '../../store/hooks';
import { setSessionUser, clearAuth } from '../../store/authSlice';
import { LoadingSpinner } from '../ui/atoms/LoadingSpinner';
import { ErrorBoundaryFallback } from '../ui/organisms/ErrorBoundary';

export interface ProtectedRouteProps {
  children: React.ReactNode;
}

type SessionState =
  | { status: 'checking' }
  | { status: 'authenticated' }
  | { status: 'unauthenticated'; code?: string }
  /** The API gave no answer about the session (network, server error, rate limit). */
  | { status: 'unavailable'; description: string };

function stateForFailure(error: unknown): SessionState {
  const { status, code, message } = (error ?? {}) as Partial<ApiClientError>;
  if (status === 401) return { status: 'unauthenticated', code };
  return {
    status: 'unavailable',
    description:
      status && message
        ? message
        : 'Sambungan ke server terganggu. Periksa koneksi Anda, lalu coba lagi.',
  };
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const location = useLocation();
  const dispatch = useAppDispatch();
  const [session, setSession] = useState<SessionState>({ status: 'checking' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    authService
      .getSession()
      .then((user) => {
        if (!active) return;
        dispatch(setSessionUser(user));
        setSession({ status: 'authenticated' });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const next = stateForFailure(error);
        // Only a refusal from the API ends the login; trouble reaching it does not.
        if (next.status === 'unauthenticated') dispatch(clearAuth());
        setSession(next);
      });

    return () => {
      active = false;
    };
  }, [dispatch, attempt]);

  if (session.status === 'checking') {
    return (
      <div
        className="min-h-screen w-screen bg-[#FBFCF7] dark:bg-[#141413] flex items-center justify-center"
        aria-label="Memeriksa sesi"
      >
        <div className="flex flex-col items-center gap-3">
          <LoadingSpinner size="lg" variant="brand" />
        </div>
      </div>
    );
  }

  if (session.status === 'unauthenticated') {
    return <Navigate to={loginPathFor(session.code)} state={{ from: location }} replace />;
  }

  if (session.status === 'unavailable') {
    return (
      <main className="min-h-screen bg-[#FBFCF7] dark:bg-[#141413] flex items-center justify-center">
        <ErrorBoundaryFallback
          title="Sesi belum bisa diperiksa"
          description={session.description}
          showHomeButton={false}
          resetErrorBoundary={() => {
            setSession({ status: 'checking' });
            setAttempt((count) => count + 1);
          }}
        />
      </main>
    );
  }

  return <>{children}</>;
};
