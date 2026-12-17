import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TaskHubHeader } from '../TaskHubHeader';

const baseProps = {
  workspaceName: 'Payment',
  onCreateFeature: vi.fn(),
  onOpenMobileFolders: vi.fn(),
};

describe('TaskHubHeader entry points (SINGLE-FEATURE-ENTRY)', () => {
  it('offers one "Buat Feature" action and no manual or AI shortcut', () => {
    const onCreateFeature = vi.fn();
    render(<TaskHubHeader {...baseProps} canCreateTask onCreateFeature={onCreateFeature} />);

    fireEvent.click(screen.getByRole('button', { name: 'Buat Feature' }));
    expect(onCreateFeature).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /manual/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tulis ide|AI/ })).not.toBeInTheDocument();
  });

  it('hides the creation action from people who cannot create Features', () => {
    render(<TaskHubHeader {...baseProps} canCreateTask={false} />);

    expect(screen.queryByRole('button', { name: 'Buat Feature' })).not.toBeInTheDocument();
  });

  it('renders inline Feature/Subtask summary metrics when provided', () => {
    render(
      <TaskHubHeader
        {...baseProps}
        canCreateTask
        summary={{ totalFeatures: 4, totalSubtasks: 14, donePercentage: 68, urgentCount: 1 }}
      />,
    );

    expect(screen.getByText('68% selesai')).toBeInTheDocument();
    expect(screen.getByText('1 mendesak')).toBeInTheDocument();
  });
});
