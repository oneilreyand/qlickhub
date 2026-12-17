import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { Select } from '../Select';

describe('Select', () => {
  it('associates its label and reports the selected value', () => {
    const onChange = vi.fn();

    render(
      <Select label="Task status" defaultValue="todo" onChange={onChange}>
        <option value="todo">To Do</option>
        <option value="done">Done</option>
      </Select>
    );

    const select = screen.getByLabelText('Task status');
    fireEvent.change(select, { target: { value: 'done' } });

    expect(select).toHaveValue('done');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('merges overriding classes cleanly with twMerge without leaving conflicting min-h-[44px]', () => {
    render(
      <Select aria-label="Compact status" className="min-h-0 border-0 bg-transparent py-0 pr-5">
        <option value="todo">To Do</option>
      </Select>,
    );

    const select = screen.getByLabelText('Compact status');
    expect(select.className).toContain('block');
    expect(select.className).toContain('min-h-0');
    expect(select.className).toContain('py-0');
    expect(select.className).not.toContain('min-h-[44px]');
    expect(select.className).not.toContain('py-[13px]');
    expect(select.className).not.toContain('bg-white');
  });
});
