import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it } from 'vitest';
import type { WorkspaceItem } from '../../lib/api/workspaceService';
import workspaceReducer from '../../store/workspaceSlice';
import { NotFoundPage } from '../NotFoundPage';

function renderAs(role: string, isInitialized = true) {
  const store = configureStore({
    reducer: { workspace: workspaceReducer },
    preloadedState: {
      workspace: {
        workspaces: [{ id: 'w1', name: 'Workspace', role } as unknown as WorkspaceItem],
        activeWorkspaceId: 'w1',
        members: [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized,
        error: null,
      },
    },
  });
  render(
    <Provider store={store}>
      <NotFoundPage />
    </Provider>,
  );
}

describe('NotFoundPage', () => {
  it('sends a Support member back to the ticket list (ADR-049)', () => {
    renderAs('support');
    expect(screen.getByRole('button', { name: 'Kembali ke Tiket User' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kembali ke Work Hub' })).not.toBeInTheDocument();
  });

  it('names a neutral home before the Workspaces are loaded (direct load)', () => {
    renderAs('support', false);
    expect(screen.getByRole('button', { name: 'Kembali ke halaman utama' })).toBeInTheDocument();
  });

  it('keeps the Work Hub button for other roles', () => {
    renderAs('qa');
    expect(screen.getByRole('button', { name: 'Kembali ke Work Hub' })).toBeInTheDocument();
  });
});
