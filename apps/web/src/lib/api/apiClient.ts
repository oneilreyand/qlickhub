/// <reference types="vite/client" />
import {
  FEATURE_SCHEDULE_CONFLICT_CODE,
  SUBTASK_SCHEDULE_OUT_OF_RANGE_CODE,
} from '@qlick/contracts';
import { explainConflict } from './conflictMessages';
import { explainLengthLimit } from './lengthLimitMessages';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/v1';
export const RATE_LIMIT_EVENT = 'qlickhub:rate-limit';

export interface RateLimitInfo {
  limit?: number;
  remaining?: number;
  retryAfterSeconds?: number;
  resetAt?: number;
}

export interface ApiOptions extends RequestInit {
  params?: Record<string, string>;
}

export interface ApiClientError extends Error {
  status?: number;
  code?: string;
  errors?: unknown[];
  missingFields?: string[];
  rateLimit?: RateLimitInfo;
}

const inFlightGetRequests = new Map<string, Promise<unknown>>();

const getRequestKey = (url: string, config: RequestInit) => {
  const headerEntries = Array.from(new Headers(config.headers).entries()).sort(
    ([first], [second]) => first.localeCompare(second),
  );
  return `${url}::${JSON.stringify(headerEntries)}`;
};

let refreshPromise: Promise<boolean> | null = null;

const getLastRateLimitValue = (header: string | null, names: string[]) => {
  if (!header) return undefined;

  let result: number | undefined;
  const expression = new RegExp(`(?:^|[;,]\\s*)(?:${names.join('|')})\\s*=\\s*(\\d+)`, 'gi');
  let match: RegExpExecArray | null;
  while ((match = expression.exec(header)) !== null) {
    const value = Number(match[1]);
    if (Number.isSafeInteger(value) && value >= 0) result = value;
  }
  return result;
};

const getRetryAfterSeconds = (headers: Headers) => {
  const retryAfter = headers.get('retry-after');
  if (!retryAfter) return undefined;

  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);

  const retryAt = Date.parse(retryAfter);
  return Number.isNaN(retryAt) ? undefined : Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
};

/** Reads IETF RateLimit draft-8 headers without exposing identifiers or server internals. */
export function getRateLimitInfo(headers: Headers): RateLimitInfo | undefined {
  const rateLimitHeader = headers.get('ratelimit');
  const policyHeader = headers.get('ratelimit-policy');
  const remaining = getLastRateLimitValue(rateLimitHeader, ['r', 'remaining']);
  const retryAfterSeconds =
    getRetryAfterSeconds(headers) ?? getLastRateLimitValue(rateLimitHeader, ['t', 'reset']);
  const limit = getLastRateLimitValue(policyHeader, ['q', 'limit']);

  if (limit === undefined && remaining === undefined && retryAfterSeconds === undefined) {
    return undefined;
  }

  return {
    limit,
    remaining,
    retryAfterSeconds,
    ...(retryAfterSeconds !== undefined && { resetAt: Date.now() + retryAfterSeconds * 1000 }),
  };
}

function notifyRateLimit(rateLimit: RateLimitInfo) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<RateLimitInfo>(RATE_LIMIT_EVENT, { detail: rateLimit }));
}

/**
 * Converts transport errors into safe, actionable copy for the product UI.
 * The API code and HTTP status are still kept on the Error instance so callers
 * can render an access-specific state when that is required.
 */
export function getHumanReadableApiErrorMessage(
  status: number,
  code?: string,
  serverMessage?: string,
): string {
  const normalizedCode = code?.toUpperCase();
  if (
    normalizedCode === FEATURE_SCHEDULE_CONFLICT_CODE ||
    normalizedCode === SUBTASK_SCHEDULE_OUT_OF_RANGE_CODE
  ) {
    return serverMessage || 'Jadwal tidak sesuai rentang Feature. Periksa tanggal lalu coba lagi.';
  }
  const normalizedServerMessage = serverMessage?.toLowerCase() || '';

  if (normalizedCode === 'INVALID_CREDENTIALS') {
    return 'Email atau kata sandi salah. Periksa kembali lalu coba masuk lagi.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('formal qa evidence is immutable')
  ) {
    return 'Bukti QA formal tidak dapat dihapus karena merupakan bagian dari riwayat pengujian. Unggah bukti pengganti bila diperlukan.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('unlink or remove permitted task records')
  ) {
    return 'Data belum dapat dihapus karena masih memiliki Requirement, dokumen, atau lampiran terkait. Lepaskan data yang diizinkan terlebih dahulu. Riwayat QA, Bug, sign-off, dan keputusan rilis tetap dipertahankan.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('latest readiness baseline still matches')
  ) {
    return 'Baseline terbaru masih sesuai dengan acuan saat ini. Baseline baru diperlukan setelah Product Brief, Requirement, Kriteria Penerimaan, atau masukan tim berubah.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('latest development and qa readiness inputs')
  ) {
    return 'Masukan terbaru dari Development dan QA harus sama-sama menyatakan siap. Owner atau Admin dapat mencatat pengecualian sementara bila benar-benar diperlukan.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('an approved product brief')
  ) {
    return 'Baseline memerlukan Product Brief yang disetujui, minimal satu Requirement aktif, dan Kriteria Penerimaan aktif untuk setiap Requirement.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('readiness baseline is required')
  ) {
    return 'Versi uji belum dapat ditetapkan karena Feature belum memiliki Baseline Kesiapan. Minta Product Owner menyetujui Brief Produk Feature ini terlebih dahulu.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('must reference a requirement linked')
  ) {
    return 'Temuan harus terkait dengan Requirement yang masih berada dalam cakupan Feature ini. Muat ulang daftar Requirement lalu coba lagi.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('current triage decision is required')
  ) {
    return 'Temuan baru dapat diselesaikan setelah posisi terbaru Product, Development, dan QA memiliki hasil triage yang masih berlaku.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('reopen this requirement finding')
  ) {
    return 'Temuan yang sudah selesai harus dibuka kembali sebelum posisi triage diubah.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('must each record a position')
  ) {
    return 'Product, Development, dan QA masing-masing harus mencatat posisi sebelum Owner atau Admin menyelesaikan perbedaan pendapat.';
  }

  if (
    normalizedCode === 'CONFLICT' &&
    normalizedServerMessage.includes('developer work is not ready to test')
  ) {
    return 'Hasil uji belum bisa dicatat: subtask Developer untuk requirement ini belum dikirim ke QA.';
  }

  if (normalizedServerMessage.includes('cannot mark qa subtask as done until all development')) {
    return 'Subtask QA belum bisa diselesaikan: masih ada subtask Developer di Feature ini yang belum disetujui atau belum selesai. Setujui pekerjaan Developer yang sudah diuji, atau tunggu Developer menyelesaikannya.';
  }

  if (normalizedCode === 'FORBIDDEN' || status === 403) {
    return 'Anda tidak memiliki izin untuk melakukan tindakan ini.';
  }

  if (normalizedCode === 'NOT_FOUND' || status === 404) {
    return 'Data yang diminta sudah tidak tersedia atau telah dihapus. Muat ulang halaman lalu coba lagi.';
  }

  if (normalizedCode === 'CONFLICT' || status === 409) {
    const explained = serverMessage ? explainConflict(serverMessage) : undefined;
    if (explained) return explained;
    return 'Tindakan tidak dapat diselesaikan karena data terkait telah berubah atau masih digunakan. Muat ulang halaman lalu coba lagi.';
  }

  if (normalizedCode === 'BAD_REQUEST' || normalizedCode === 'VALIDATION_ERROR' || status === 400) {
    const tooLong = serverMessage ? explainLengthLimit(serverMessage) : undefined;
    if (tooLong) return tooLong;
    return 'Data yang diisi belum valid. Periksa kembali informasi yang diperlukan lalu coba lagi.';
  }

  if (status === 401) {
    return 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.';
  }

  if (normalizedCode === 'TOO_MANY_REQUESTS' && serverMessage) {
    // The API writes these limits in Indonesian for the user (e.g. Ingatkan PO, 1× per 24 jam).
    return serverMessage;
  }

  if (normalizedCode === 'RATE_LIMITED' || status === 429) {
    return 'Batas permintaan telah tercapai. Silakan tunggu sebelum mencoba lagi.';
  }

  if (status >= 500) {
    return 'Terjadi gangguan pada layanan. Coba lagi beberapa saat.';
  }

  return 'Tindakan tidak dapat diselesaikan. Coba lagi.';
}

async function attemptTokenRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

import { clearSessionScopedData } from '../storage/browserStorage';

function handleAuthFailure(errorCode?: string) {
  clearSessionScopedData();
  if (window.location.pathname !== '/login') {
    const reason = errorCode === 'SESSION_OVERRIDDEN' ? '?reason=session_overridden' : '';
    window.location.href = `/login${reason}`;
  }
}

async function sendRequest<T>(
  url: string,
  config: RequestInit,
  endpoint: string,
  isRetry = false,
): Promise<T> {
  const response = await fetch(url, config);

  if (!response.ok) {
    let errorMessage = `HTTP Error ${response.status}: ${response.statusText}`;
    let errorCode = '';
    let validationErrors: unknown[] | undefined = undefined;
    let missingFields: string[] | undefined = undefined;

    try {
      const errorData = await response.json();
      if (errorData.error?.code) {
        errorCode = errorData.error.code;
      } else if (typeof errorData.code === 'string') {
        // RFC 9457 problem details (`sendProblemDetails`) carry `code` at the top level.
        errorCode = errorData.code;
      }

      if (errorData.detail) {
        errorMessage = errorData.detail;
      } else if (errorData.message) {
        errorMessage = errorData.message;
      } else if (errorData.error?.message) {
        errorMessage = errorData.error.message;
      }

      if (Array.isArray(errorData.errors)) {
        validationErrors = errorData.errors;
      }
      if (Array.isArray(errorData.missingFields)) {
        missingFields = errorData.missingFields;
      }
    } catch {
      // JSON parsing failed, use default message
    }

    // Attempt automatic silent refresh if 401 occurs on ordinary endpoints
    if (
      response.status === 401 &&
      !endpoint.includes('/auth/login') &&
      !endpoint.includes('/auth/refresh') &&
      !isRetry
    ) {
      const refreshed = await attemptTokenRefresh();
      if (refreshed) {
        // Retry original request with refreshed session cookie
        return sendRequest<T>(url, config, endpoint, true);
      }
      handleAuthFailure(errorCode);
    } else if (response.status === 401 && !endpoint.includes('/auth/login')) {
      handleAuthFailure(errorCode);
    }

    const rateLimit = getRateLimitInfo(response.headers);
    // A business limit (TOO_MANY_REQUESTS, e.g. one PO reminder per 24 hours) is answered where it
    // happened; only the request rate limiter drives the global countdown (UXP-3).
    if (response.status === 429 && errorCode?.toUpperCase() !== 'TOO_MANY_REQUESTS') {
      // Every 429 must remain actionable even if a proxy stripped standard headers.
      notifyRateLimit(rateLimit ?? { remaining: 0 });
    }

    const error = new Error(
      getHumanReadableApiErrorMessage(response.status, errorCode, errorMessage),
    ) as ApiClientError;
    error.status = response.status;
    error.code = errorCode || undefined;
    if (validationErrors) {
      error.errors = validationErrors;
    }
    if (missingFields) {
      error.missingFields = missingFields;
    }
    if (response.status === 429) {
      error.rateLimit = rateLimit ?? { remaining: 0 };
    }
    throw error;
  }

  // 204 No Content (mis. DELETE) tidak punya body untuk di-parse.
  if (response.status === 204) return undefined as T;

  return response.json();
}

export async function apiClient<T = unknown>(
  endpoint: string,
  options: ApiOptions = {},
): Promise<T> {
  const { params, headers, ...customConfig } = options;

  let url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  if (params) {
    const searchParams = new URLSearchParams(params);
    url += `?${searchParams.toString()}`;
  }

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const config: RequestInit = {
    method: options.method || 'GET',
    headers: {
      ...defaultHeaders,
      ...headers,
    },
    ...customConfig,
    credentials: 'include',
  };

  const method = config.method?.toUpperCase() || 'GET';
  if (method !== 'GET' || config.signal) {
    return sendRequest<T>(url, config, endpoint);
  }

  const requestKey = getRequestKey(url, config);
  const existingRequest = inFlightGetRequests.get(requestKey);
  if (existingRequest) {
    return existingRequest as Promise<T>;
  }

  const request = sendRequest<T>(url, config, endpoint);
  inFlightGetRequests.set(requestKey, request);

  try {
    return await request;
  } finally {
    if (inFlightGetRequests.get(requestKey) === request) {
      inFlightGetRequests.delete(requestKey);
    }
  }
}
