const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
const fullFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'long' });
const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (value) => (value ? dateTimeFormat.format(new Date(value)) : '—');
export const formatFullDateTime = (value) => fullFormat.format(new Date(value));
export const formatDate = (value) => (value ? dateFormat.format(new Date(value)) : '—');

/** Two largest units: "2d 4h", "3h 05m", "8h", "12m 30s". */
export function formatDuration(ms, { seconds = false } = {}) {
  const total = Math.abs(ms);
  const days = Math.floor(total / DAY);
  const hours = Math.floor((total % DAY) / HOUR);
  const minutes = Math.floor((total % HOUR) / MINUTE);
  if (days) return `${days}d ${hours}h`;
  if (hours) return minutes || seconds ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${hours}h`;
  if (seconds) return `${minutes}m ${String(Math.floor((total % MINUTE) / 1000)).padStart(2, '0')}s`;
  return minutes ? `${minutes}m` : 'under 1m';
}

export const formatMinutes = (minutes) =>
  minutes % 60 === 0 && minutes >= 60 ? `${minutes / 60}h` : `${minutes}m`;

export function formatRelative(value, now) {
  const elapsed = now - new Date(value).getTime();
  if (Math.abs(elapsed) < MINUTE) return 'just now';
  const [largest] = formatDuration(elapsed).split(' ');
  return elapsed > 0 ? `${largest} ago` : `in ${largest}`;
}

/** Converts between ISO strings and the local-time value of <input type="datetime-local">. */
export function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * MINUTE).toISOString().slice(0, 16);
}
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);

export const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;
