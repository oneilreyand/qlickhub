/** API codes that have their own explanation on the login page (`LoginPage`). */
const REASON_BY_CODE: Record<string, string> = {
  SESSION_OVERRIDDEN: 'session_overridden',
  SESSION_EXPIRED: 'session_expired',
};

/** Login address after the API refused the session, with the reason when there is one to show. */
export function loginPathFor(errorCode?: string): string {
  const reason = errorCode ? REASON_BY_CODE[errorCode] : undefined;
  return reason ? `/login?reason=${reason}` : '/login';
}
