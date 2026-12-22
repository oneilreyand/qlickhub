import { useCallback, useSyncExternalStore } from 'react';

/** Follows a CSS media query. Without `matchMedia` (tests, server) it returns `fallback`. */
export function useMediaQuery(query: string, fallback = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener?.('change', onChange);
      return () => list?.removeEventListener?.('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query)?.matches ?? fallback,
    () => fallback,
  );
}

/** Below Tailwind `md`: long sections start folded and controls use their short label. */
export const useIsPhone = () => useMediaQuery('(max-width: 767px)');

/** The content area next to the Sidebar is too narrow for a six-column table: use a list. */
export const useIsNarrow = () => useMediaQuery('(max-width: 1179px)');
