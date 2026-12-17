/**
 * Shared date utility helpers for the API layer.
 *
 * Canonical implementations — do not redeclare these in individual service files.
 * Import from here:
 *   import { iso, isoDate, addDays, addDaysToIsoDate } from '../../utils/dateUtils.js';
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Converts any date-like value to an ISO 8601 UTC string.
 *
 * - `Date` objects and parseable strings are converted directly.
 * - `null` / `undefined` / unparseable values fall back to the current instant.
 *
 * @param value - A Date object, ISO string, or nullish value.
 * @returns An ISO 8601 string, e.g. `"2026-09-02T14:30:00.000Z"`.
 */
export function iso(value?: Date | string | null): string {
  if (!value) return new Date().toISOString();
  const d = new Date(value);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/**
 * Converts a date-like value (or epoch milliseconds) to a UTC calendar date string (`YYYY-MM-DD`).
 * Nullish or unparseable values fall back to today's UTC date.
 */
export function isoDate(value?: Date | number | string | null): string {
  if (value === null || value === undefined) return new Date().toISOString().slice(0, 10);
  const d = new Date(value);
  return isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
}

/**
 * Adds a whole or fractional number of 24-hour UTC days to a `Date`, returning a new `Date`.
 */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/**
 * Adds `days` UTC calendar days to an ISO date string (`YYYY-MM-DD`) and returns `YYYY-MM-DD`.
 */
export function addDaysToIsoDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}
