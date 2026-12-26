let offsetMs = 0;

/**
 * Remembers how far this device's clock is from the server's, so SLA countdowns stay right
 * even when the device clock is wrong. The Date header has one-second precision.
 */
export function syncServerClock(dateHeader) {
  const serverTime = Date.parse(dateHeader ?? '');
  if (Number.isNaN(serverTime)) return;
  const difference = serverTime - Date.now();
  offsetMs = Math.abs(difference) < 2000 ? 0 : difference;
}

export const serverNow = () => Date.now() + offsetMs;
