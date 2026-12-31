import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginShowcase } from '../LoginShowcase';

const TEAM = 'PO, Developer, dan QA bekerja di satu alur';
const BOARD = 'Papan kerja dengan Task yang berpindah tahap';
const shown = () => screen.getByRole('img').getAttribute('aria-label');

describe('LoginShowcase', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows one drawing at a time and moves on by itself', () => {
    render(<LoginShowcase />);
    expect(shown()).toBe(TEAM);
    act(() => vi.advanceTimersByTime(7000));
    expect(shown()).toBe(BOARD);
  });

  it('returns to the first drawing after the last one', () => {
    render(<LoginShowcase />);
    for (let slide = 0; slide < 4; slide += 1) act(() => vi.advanceTimersByTime(7000));
    expect(shown()).toBe(TEAM);
  });

  it('stays on the drawing while paused', () => {
    render(<LoginShowcase />);
    fireEvent.click(screen.getByRole('button', { name: 'Jeda gambar' }));
    act(() => vi.advanceTimersByTime(30000));
    expect(shown()).toBe(TEAM);
    expect(screen.getByRole('button', { name: 'Putar gambar' })).toBeInTheDocument();
  });

  it('opens the chosen drawing', () => {
    render(<LoginShowcase />);
    fireEvent.click(screen.getByRole('button', { name: /Gambar 4 dari 4/ }));
    expect(shown()).toBe('Tim merayakan rilis yang meluncur');
  });

  it('starts paused when the person asks for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<LoginShowcase />);
    act(() => vi.advanceTimersByTime(30000));
    expect(shown()).toBe(TEAM);
  });
});
