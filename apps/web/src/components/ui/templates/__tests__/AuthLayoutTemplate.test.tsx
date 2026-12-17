import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthLayoutTemplate } from '../AuthLayoutTemplate';

describe('AuthLayoutTemplate', () => {
  it('renders centered layout card with content', () => {
    render(
      <AuthLayoutTemplate variant="centered">
        <h1>Reset Password</h1>
      </AuthLayoutTemplate>,
    );

    expect(screen.getByRole('heading', { name: 'Reset Password' })).toBeInTheDocument();
  });

  it('renders split layout with hero and mobile banner slots', () => {
    render(
      <AuthLayoutTemplate
        variant="split"
        hero={<aside data-testid="hero-slot">Hero</aside>}
        mobileBanner={<div data-testid="mobile-banner">Banner</div>}
      >
        <h1>Login</h1>
      </AuthLayoutTemplate>,
    );

    expect(screen.getByTestId('hero-slot')).toBeInTheDocument();
    expect(screen.getByTestId('mobile-banner')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  });
});
