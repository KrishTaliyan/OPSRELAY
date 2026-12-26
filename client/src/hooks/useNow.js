import { useEffect, useState } from 'react';
import { serverNow } from '../lib/serverClock.js';

/** The current server time, refreshed on an interval so relative times and countdowns move. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
