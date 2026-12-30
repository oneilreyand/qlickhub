import { render, screen } from '@testing-library/react';
import { CheckCircle2 } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { EmptyState } from '../EmptyState';

describe('EmptyState', () => {
  it('shows the illustration instead of the icon and leaves naming to the title', () => {
    const { container } = render(
      <EmptyState
        icon={<CheckCircle2 data-testid="empty-state-icon" />}
        title="Nothing pending"
        description="There is no work requiring attention."
        illustration="all-done"
      />,
    );

    expect(container.querySelector('svg.ill')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByTestId('empty-state-icon')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nothing pending' })).toBeInTheDocument();
  });

  it('keeps the supplied icon visible when no illustration exists', () => {
    render(
      <EmptyState
        icon={<CheckCircle2 data-testid="empty-state-icon" />}
        title="Nothing pending"
        description="There is no work requiring attention."
      />,
    );

    expect(screen.getByTestId('empty-state-icon').parentElement).toHaveClass('grid');
    expect(screen.getByTestId('empty-state-icon').parentElement).not.toHaveClass('hidden');
  });
});
