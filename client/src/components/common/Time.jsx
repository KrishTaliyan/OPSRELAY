import { useNow } from '../../hooks/useNow.js';
import { formatFullDateTime, formatRelative } from '../../utils/format.js';

/** Relative time, with the exact moment on hover. */
export function RelativeTime({ value, fallback = '—' }) {
  const now = useNow();
  if (!value) return <span className="text-muted">{fallback}</span>;
  return (
    <time dateTime={value} title={formatFullDateTime(value)} className="whitespace-nowrap">
      {formatRelative(value, now)}
    </time>
  );
}
