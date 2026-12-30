import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Illustration } from '../Illustration';

describe('Illustration Atom', () => {
  it('is announced by its title', () => {
    render(<Illustration name="tasks" title="Tidak ada Task" />);
    expect(screen.getByRole('img', { name: 'Tidak ada Task' })).toBeInTheDocument();
  });

  it('is hidden from assistive technology without a title', () => {
    const { container } = render(<Illustration name="tasks" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps the login drawings on the dark tokens in both themes', () => {
    render(<Illustration name="login-team" title="Alur kerja" />);
    expect(screen.getByRole('img', { name: 'Alur kerja' })).toHaveClass('dark');
  });
});
