/**
 * Shared validation patterns for the API layer.
 *
 * Canonical definitions — avoid redeclaring UUID regexes across controllers/routes/services.
 */

/** General UUID format (accepts any hex version/variant, case-insensitive). */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strict RFC 4122 UUID format (versions 1–5, variants 8/9/a/b). */
export const RFC_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** UUID format supporting RFC 4122 and newer versions 6–8 (variants 8/9/a/b). */
export const MODERN_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
