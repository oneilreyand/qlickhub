import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  getHumanReadableApiErrorMessage,
  getRateLimitInfo,
  RATE_LIMIT_EVENT,
} from '../apiClient';

describe('apiClient error metadata', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps HTTP status and application code while returning safe permission copy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 'FORBIDDEN', message: 'Jejak Delivery access denied' } }),
          {
            status: 403,
            statusText: 'Forbidden',
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    );

    await expect(apiClient('/restricted-delivery-trace')).rejects.toMatchObject({
      message: 'Anda tidak memiliki izin untuk melakukan tindakan ini.',
      status: 403,
      code: 'FORBIDDEN',
    });
  });

  it('reads the code of RFC 9457 problem details so specific copy is shown (E2E-SDLC-FLOW)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            type: 'https://tools.ietf.org/html/rfc9457',
            title: 'Conflict',
            status: 409,
            detail:
              'A persisted Feature Readiness Baseline is required before creating a scoped Test Cycle.',
            code: 'CONFLICT',
          }),
          { status: 409, statusText: 'Conflict', headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(apiClient('/workspaces/w/qa-test-cycles')).rejects.toMatchObject({
      message: expect.stringMatching(/Product Owner menyetujui Brief Produk/),
      status: 409,
      code: 'CONFLICT',
    });
  });

  it('explains a Test Result refused because Developer work is not ready', () => {
    expect(
      getHumanReadableApiErrorMessage(
        409,
        'CONFLICT',
        'Developer work is not ready to test (1 of 2 Developer subtasks in review or done). Waiting for: API.',
      ),
    ).toMatch(/subtask Developer untuk requirement ini belum dikirim ke QA/);
  });

  it('explains bukti QA permanen and deletion blockers without exposing backend detail', () => {
    expect(
      getHumanReadableApiErrorMessage(
        409,
        'CONFLICT',
        'Formal QA evidence is immutable and cannot be deleted. Upload a replacement attachment instead.',
      ),
    ).toMatch(/Bukti QA formal tidak dapat dihapus/i);

    expect(
      getHumanReadableApiErrorMessage(
        409,
        'CONFLICT',
        'Unlink or remove permitted Task records before deletion. Immutable delivery history cannot be deleted.',
      ),
    ).toMatch(/masih memiliki Requirement, dokumen, atau lampiran terkait/i);
  });

  it('names the field and the limit when text is too long', () => {
    expect(
      getHumanReadableApiErrorMessage(
        400,
        'BAD_REQUEST',
        'description: String must contain at most 20000 character(s)',
      ),
    ).toBe('Deskripsi terlalu panjang. Maksimal 20.000 karakter; ringkas isinya lalu simpan lagi.');
    expect(
      getHumanReadableApiErrorMessage(
        400,
        'BAD_REQUEST',
        'priority: Invalid enum value; title: String must contain at most 200 character(s)',
      ),
    ).toBe('Judul terlalu panjang. Maksimal 200 karakter; ringkas isinya lalu simpan lagi.');
    // An unknown field is never shown by its technical name.
    expect(
      getHumanReadableApiErrorMessage(
        400,
        'BAD_REQUEST',
        'metadata.note: String must contain at most 50 character(s)',
      ),
    ).toBe(
      'Salah satu isian terlalu panjang. Maksimal 50 karakter; ringkas isinya lalu simpan lagi.',
    );
    expect(getHumanReadableApiErrorMessage(400, 'BAD_REQUEST', 'title: Required')).toBe(
      'Data yang diisi belum valid. Periksa kembali informasi yang diperlukan lalu coba lagi.',
    );
  });

  it('does not expose server detail for service failures', () => {
    expect(getHumanReadableApiErrorMessage(500, 'INTERNAL_ERROR', 'database password leaked')).toBe(
      'Terjadi gangguan pada layanan. Coba lagi beberapa saat.',
    );
  });

  it('identifies invalid login credentials instead of calling them an expired session', () => {
    expect(
      getHumanReadableApiErrorMessage(
        401,
        'INVALID_CREDENTIALS',
        'Email or password is incorrect.',
      ),
    ).toBe('Email atau kata sandi salah. Periksa kembali lalu coba masuk lagi.');
  });

  it('explains Requirement finding scope and triage blockers in natural Indonesian', () => {
    expect(
      getHumanReadableApiErrorMessage(
        409,
        'CONFLICT',
        'A Requirement finding must reference a Requirement linked to this Feature.',
      ),
    ).toMatch(/masih berada dalam cakupan Feature/i);
    expect(
      getHumanReadableApiErrorMessage(
        409,
        'CONFLICT',
        'A current triage decision is required before resolving a Requirement finding.',
      ),
    ).toMatch(/posisi terbaru Product, Development, dan QA/i);
  });

  it('explains a missing Feature Readiness Baseline instead of asking for a reload', () => {
    const message = getHumanReadableApiErrorMessage(
      409,
      'CONFLICT',
      'A persisted Feature Readiness Baseline is required before creating a scoped Test Cycle.',
    );
    expect(message).toMatch(/Product Owner menyetujui Brief Produk/i);
    expect(message).not.toMatch(/Muat ulang/i);
  });

  it('uses the endpoint-specific draft-8 quota when multiple rate limiters add headers', () => {
    const rateLimit = getRateLimitInfo(
      new Headers({
        RateLimit: '"api"; r=99; t=300, "login"; r=0; t=42',
        'RateLimit-Policy': '"api"; q=100; w=300, "login"; q=3; w=300',
        'Retry-After': '42',
      }),
    );

    expect(rateLimit).toMatchObject({ limit: 3, remaining: 0, retryAfterSeconds: 42 });
  });

  it('emits safe quota information when a request is rate limited', async () => {
    const onRateLimit = vi.fn();
    window.addEventListener(RATE_LIMIT_EVENT, onRateLimit);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'RATE_LIMITED' } }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            RateLimit: '"api"; r=0; t=18',
            'RateLimit-Policy': '"api"; q=100; w=300',
            'Retry-After': '18',
          },
        }),
      ),
    );

    await expect(apiClient('/limited')).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      rateLimit: { limit: 100, remaining: 0, retryAfterSeconds: 18 },
    });
    expect(onRateLimit).toHaveBeenCalledOnce();
    window.removeEventListener(RATE_LIMIT_EVENT, onRateLimit);
  });

  it('still emits actionable feedback when a 429 has no rate-limit headers', async () => {
    const onRateLimit = vi.fn();
    window.addEventListener(RATE_LIMIT_EVENT, onRateLimit);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'RATE_LIMITED' } }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(apiClient('/limited-without-headers')).rejects.toMatchObject({
      status: 429,
      rateLimit: { remaining: 0 },
    });
    expect(onRateLimit).toHaveBeenCalledWith(expect.objectContaining({ detail: { remaining: 0 } }));
    window.removeEventListener(RATE_LIMIT_EVENT, onRateLimit);
  });
});

describe('Feature schedule error contract', () => {
  it('retains actionable server dates and child names for the dedicated range codes', () => {
    const conflict =
      'Rentang Feature 2026-11-01–2026-11-15 bertentangan dengan Subtask Integrasi API: 2026-11-20.';
    expect(getHumanReadableApiErrorMessage(409, 'FEATURE_SCHEDULE_CONFLICT', conflict)).toBe(
      conflict,
    );
    const range = 'Jadwal Subtask harus di dalam rentang Feature 2026-11-01–2026-11-30.';
    expect(getHumanReadableApiErrorMessage(400, 'SUBTASK_SCHEDULE_OUT_OF_RANGE', range)).toBe(
      range,
    );
  });
});
