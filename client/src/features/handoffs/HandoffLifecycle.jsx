import { Check } from 'lucide-react';
import { HANDOFF_STATUS } from '../../lib/options.js';
import { formatDateTime } from '../../utils/format.js';

/** The four stages, each with the person and time that recorded it. */
export function HandoffLifecycle({ handoff }) {
  const stages = [
    ['DRAFT', handoff.createdBy, handoff.createdAt],
    ['PUBLISHED', handoff.publishedBy, handoff.publishedAt],
    ['ACKNOWLEDGED', handoff.acknowledgedBy, handoff.acknowledgedAt],
    ['COMPLETED', handoff.completedBy, handoff.completedAt],
  ];
  const current = stages.findIndex(([status]) => status === handoff.status);

  return (
    <ol
      aria-label="Handoff progress"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-sm shadow-shade lg:grid-cols-4"
    >
      {stages.map(([status, person, at], index) => {
        const isReached = index <= current;
        return (
          <li
            key={status}
            aria-current={index === current ? 'step' : undefined}
            className={`flex gap-3 px-4 py-3 ${index === current ? 'bg-raised' : 'bg-surface'}`}
          >
            <span
              aria-hidden
              className={`mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border ${
                isReached ? 'border-accent bg-accent text-canvas' : 'border-line-strong'
              }`}
            >
              {isReached && <Check className="size-3" strokeWidth={3} />}
            </span>
            <div className="min-w-0">
              <p className={isReached ? 'font-medium text-ink' : 'text-muted'}>{HANDOFF_STATUS[status]}</p>
              {isReached && (
                <p className="mt-0.5 text-[13px] text-muted">
                  {person?.name}
                  <br />
                  {formatDateTime(at)}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
