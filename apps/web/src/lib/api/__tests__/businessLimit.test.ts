import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, getHumanReadableApiErrorMessage, RATE_LIMIT_EVENT } from '../apiClient';

describe('business 429 limits (UX-POLISH-AUDIT UXP-3)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the API message of a business limit as is', () => {
    const text =
      'Pengingat sudah dikirim dalam 24 jam terakhir. Silakan tunggu sebelum mengingatkan kembali.';
    expect(getHumanReadableApiErrorMessage(429, 'TOO_MANY_REQUESTS', text)).toBe(text);
    expect(getHumanReadableApiErrorMessage(429, 'RATE_LIMITED', 'Too many')).toMatch(
      /Batas permintaan/,
    );
  });

  it('does not start the global rate-limit countdown for a business limit', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ code: 'TOO_MANY_REQUESTS', detail: 'Pengingat sudah dikirim.' }),
            { status: 429, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
    );
    const listener = vi.fn();
    window.addEventListener(RATE_LIMIT_EVENT, listener);
    try {
      await expect(
        apiClient('/workspaces/w/features/f/remind-po', { method: 'POST' }),
      ).rejects.toThrow('Pengingat sudah dikirim.');
      expect(listener).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(RATE_LIMIT_EVENT, listener);
    }
  });
});
