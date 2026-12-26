import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Keeps list filters in the URL, so filtered views can be bookmarked, shared and restored by
 * the back button. Empty and default values are left out of the address.
 */
export function useUrlFilters(defaults) {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(
    () =>
      Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, params.get(key) ?? fallback])),
    [defaults, params],
  );

  const setFilters = useCallback(
    (changes) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          // On paged lists, any change other than paging starts again from the first page.
          const applied = 'page' in defaults ? { page: '1', ...changes } : changes;
          for (const [key, value] of Object.entries(applied)) {
            if (value === '' || value == null || String(value) === String(defaults[key])) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      ),
    [defaults, setParams],
  );

  const activeCount = Object.keys(defaults).filter(
    (key) => !['page', 'sortBy', 'sortOrder'].includes(key) && filters[key] !== defaults[key],
  ).length;

  const reset = useCallback(() => setParams({}, { replace: true }), [setParams]);
  return { filters, setFilters, reset, activeCount };
}
