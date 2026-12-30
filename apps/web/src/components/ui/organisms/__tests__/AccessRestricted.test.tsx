import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AccessRestricted } from '../AccessRestricted';

describe('AccessRestricted Organism', () => {
  it('renders illustration and the restricted message', () => {
    render(
      <MemoryRouter>
        <AccessRestricted workspaceName="Billing & Core QA" />
      </MemoryRouter>,
    );

    const img = screen.getByRole('img', { name: 'Ilustrasi akses dibatasi' });
    expect(img).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /akses dibatasi/i })).toBeInTheDocument();
    expect(screen.getByText(/Billing & Core QA/i)).toBeInTheDocument();
  });

  it('handles custom onAction callback when button is clicked', () => {
    const handleAction = vi.fn();
    render(
      <MemoryRouter>
        <AccessRestricted
          title="Custom Forbidden"
          description="You cannot view this page"
          actionLabel="Go Back"
          onAction={handleAction}
        />
      </MemoryRouter>,
    );

    const actionBtn = screen.getByRole('button', { name: /go back/i });
    fireEvent.click(actionBtn);
    expect(handleAction).toHaveBeenCalledTimes(1);
  });
});
