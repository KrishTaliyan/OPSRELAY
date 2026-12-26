import { useEffect, useState } from 'react';

/** Follows `value` once it has stopped changing for a moment. */
export function useDebounced(value, delayMs = 200) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}
