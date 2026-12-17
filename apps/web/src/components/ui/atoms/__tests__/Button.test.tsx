import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '../Button';

describe('Button', () => {
  it('keeps the compact button at the canonical 44px touch target', () => {
    render(<Button size="sm">Aksi ringkas</Button>);

    expect(screen.getByRole('button', { name: 'Aksi ringkas' })).toHaveClass('min-h-[44px]');
  });

  it('supports inline link variant without inflating list row height', () => {
    render(
      <Button variant="link" size="sm">
        Buka item
      </Button>,
    );

    const btn = screen.getByRole('button', { name: 'Buka item' });
    expect(btn).toHaveClass('hover:underline');
    expect(btn).not.toHaveClass('min-h-[44px]');
  });
});
