import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { store } from '../../../store/store';
import { AppLayout } from '../AppLayout';

vi.mock('../Header', () => ({ Header: () => null }));
vi.mock('../../ui/molecules/GlobalSnackbarHost', () => ({ GlobalSnackbarHost: () => null }));
vi.mock('../../auth/SessionTimeoutModal', () => ({ SessionTimeoutModal: () => null }));
vi.mock('../../ui/organisms/RoleOnboardingModal', () => ({ RoleOnboardingModal: () => null }));

const renderAt = (path: string) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <AppLayout>
          <p>Isi halaman</p>
        </AppLayout>
      </MemoryRouter>
    </Provider>,
  );

const rail = (container: HTMLElement) => container.querySelector<HTMLElement>('.app-rail');

describe('Sidebar rail (UI-LIGHT-MOTION)', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it('rests as a rail, keeps menu names readable, and stays open once pinned', () => {
    const view = renderAt('/my-tasks');
    expect(rail(view.container)).toHaveAttribute('data-rail', 'true');
    expect(screen.getByRole('link', { name: 'Tugas Saya' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    const pin = screen.getByRole('button', { name: 'Sematkan sidebar' });
    expect(pin).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(pin);
    expect(pin).toHaveAttribute('aria-pressed', 'true');
    expect(rail(view.container)).toHaveAttribute('data-rail', 'false');

    view.unmount();
    expect(rail(renderAt('/my-tasks').container)).toHaveAttribute('data-rail', 'false');
  });

  it('behaves the same on Task Hub, where the folders open together with the Sidebar', () => {
    const { container } = renderAt('/work?tab=tasks');
    expect(rail(container)).toHaveAttribute('data-rail', 'true');
    expect(screen.getByRole('navigation', { name: 'Hierarki folder' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sematkan sidebar' }));
    expect(rail(container)).toHaveAttribute('data-rail', 'false');
  });
});
