import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorBoundary, ErrorBoundaryFallback } from '../ErrorBoundary';

const ProblemChild: React.FC<{ shouldThrow?: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error('Test crash inside ProblemChild');
  }
  return <div>Healthy Child Content</div>;
};

describe('ErrorBoundary & ErrorBoundaryFallback Organism', () => {
  it('renders illustration and the given copy', () => {
    render(
      <ErrorBoundaryFallback title="Custom Error Title" description="Custom error description" />,
    );

    const img = screen.getByRole('img', { name: 'Ilustrasi kesalahan' });
    expect(img).toBeInTheDocument();
    expect(screen.getByText('Custom Error Title')).toBeInTheDocument();
    expect(screen.getByText('Custom error description')).toBeInTheDocument();
  });

  it('catches runtime exception in child component and renders fallback', () => {
    // Suppress console.error in vitest output for expected test error
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Terjadi Kesalahan')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ilustrasi kesalahan' })).toBeInTheDocument();

    spy.mockRestore();
  });

  it('handles reset callback when Try Again button is clicked', () => {
    const handleReset = vi.fn();
    render(
      <ErrorBoundaryFallback error={new Error('Sample error')} resetErrorBoundary={handleReset} />,
    );

    const tryAgainButton = screen.getByRole('button', { name: /coba lagi/i });
    fireEvent.click(tryAgainButton);
    expect(handleReset).toHaveBeenCalledTimes(1);
  });

  it('performs a full reload for a stale lazy route chunk instead of only resetting the boundary', () => {
    const handleReset = vi.fn();
    const reloadPage = vi.fn();
    render(
      <ErrorBoundaryFallback
        error={new TypeError('Failed to fetch dynamically imported module')}
        resetErrorBoundary={handleReset}
        reloadPage={reloadPage}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(handleReset).not.toHaveBeenCalled();
  });

  it('recovers from an active error when resetKey changes without remounting healthy children', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onMount = vi.fn();
    const TrackedChild: React.FC<{ shouldThrow?: boolean }> = ({ shouldThrow }) => {
      React.useEffect(() => {
        onMount();
      }, []);
      if (shouldThrow) throw new Error('Crash');
      return <div>Healthy After Reset</div>;
    };

    const { rerender } = render(
      <ErrorBoundary resetKey="?tahap=task">
        <TrackedChild shouldThrow={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Healthy After Reset')).toBeInTheDocument();
    expect(onMount).toHaveBeenCalledTimes(1);

    rerender(
      <ErrorBoundary resetKey="">
        <TrackedChild shouldThrow={false} />
      </ErrorBoundary>,
    );
    expect(onMount).toHaveBeenCalledTimes(1);

    rerender(
      <ErrorBoundary resetKey="?tahap=broken">
        <TrackedChild shouldThrow={true} />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Terjadi Kesalahan')).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKey="?tahap=ok">
        <TrackedChild shouldThrow={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Healthy After Reset')).toBeInTheDocument();

    spy.mockRestore();
  });
});
