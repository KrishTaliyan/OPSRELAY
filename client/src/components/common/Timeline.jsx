import { RelativeTime } from './Time.jsx';

const DOT = {
  RESOLVED: 'bg-ok',
  COMPLETED: 'bg-ok',
  PUBLISHED: 'bg-warn',
  STATUS_CORRECTED: 'bg-crit',
  SEVERITY_CHANGED: 'bg-high',
  ACKNOWLEDGED: 'bg-accent',
  STATUS_CHANGED: 'bg-accent',
};

/** A list of audit events, newest first. */
export const Timeline = ({ events }) => (
  <ol className="relative">
    {events.map((event, index) => (
      <li key={event.id} className="relative flex gap-3.5 pb-4 last:pb-0">
        {index < events.length - 1 && (
          <span aria-hidden className="absolute top-3 bottom-[-6px] left-1 w-px bg-line-strong" />
        )}
        <span
          aria-hidden
          className={`relative mt-1.5 size-[9px] shrink-0 rounded-full ring-4 ring-surface ${DOT[event.type] ?? 'bg-muted'}`}
        />
        <div className="min-w-0 flex-1">
          <p className="break-words text-ink">{event.message}</p>
          <p className="mt-0.5 text-[13px] text-muted">
            {event.actor?.name ?? 'Unknown user'} · <RelativeTime value={event.createdAt} />
          </p>
        </div>
      </li>
    ))}
  </ol>
);
