import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useSlidingIndicator } from '../useSlidingIndicator';

const List = ({ active }: { active: string }) => {
  const { containerRef, indicatorRef } = useSlidingIndicator<HTMLDivElement, HTMLDivElement>(
    active,
    '[aria-selected="true"]',
    'x',
  );
  return (
    <div ref={containerRef} data-testid="list">
      {['a', 'b'].map((id) => (
        <button key={id} role="tab" aria-selected={id === active} data-left={id === 'a' ? 0 : 80}>
          {id}
        </button>
      ))}
      <div ref={indicatorRef} data-testid="indicator" />
    </div>
  );
};

afterEach(() => vi.restoreAllMocks());

describe('useSlidingIndicator', () => {
  it('follows the active item and clears itself when nothing is active', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(72);
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return Number(this.dataset.left ?? 0);
    });
    const { getByTestId, rerender } = render(<List active="a" />);
    expect(getByTestId('list')).toHaveAttribute('data-slide', 'ready');
    expect(getByTestId('indicator').style.transform).toBe('translateX(0px)');

    rerender(<List active="b" />);
    expect(getByTestId('indicator').style.transform).toBe('translateX(80px)');
    expect(getByTestId('indicator').style.width).toBe('72px');

    rerender(<List active="" />);
    expect(getByTestId('list')).not.toHaveAttribute('data-slide');
  });

  it('leaves the active item its own background when it cannot be measured', () => {
    const { getByTestId } = render(<List active="a" />);
    expect(getByTestId('list')).not.toHaveAttribute('data-slide');
  });
});
