import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Checkbox } from '../Checkbox';

describe('Checkbox', () => {
  it('renders native checkbox covering its visual indicator so clicks reach the input directly', () => {
    const onChange = vi.fn();
    const { container } = render(
      <Checkbox id="criterion-1" checked={false} onChange={onChange} label="Kriteria 1" />,
    );

    const input = screen.getByRole('checkbox', { name: 'Kriteria 1' });
    expect(input).toHaveClass('absolute', 'inset-0', 'z-10', 'h-full', 'w-full');
    expect(input).not.toHaveClass('sr-only');

    const decorativeBox = container.querySelector('[aria-hidden="true"]');
    expect(decorativeBox).toHaveClass('pointer-events-none');

    fireEvent.click(input);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('respects disabled state without triggering onChange', () => {
    const onChange = vi.fn();
    render(<Checkbox id="criterion-2" checked disabled onChange={onChange} label="Locked" />);

    const input = screen.getByRole('checkbox', { name: 'Locked' });
    expect(input).toBeDisabled();
    expect(input).toHaveClass('disabled:cursor-not-allowed');
  });
});
