import { Check } from 'lucide-react';
import { INCIDENT_STATUS } from '../../lib/options.js';

const STEPS = Object.keys(INCIDENT_STATUS);

/** Where the incident is in its lifecycle, and what is left. */
export function Lifecycle({ status, onCorrect }) {
  const current = STEPS.indexOf(status);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-line bg-surface px-4 py-3">
      <ol className="flex flex-1 flex-wrap items-center gap-x-2 gap-y-2" aria-label="Lifecycle">
        {STEPS.map((step, index) => {
          const isDone = index < current || status === 'RESOLVED';
          const isCurrent = index === current;
          return (
            <li
              key={step}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex items-center gap-2 ${index > current ? 'text-muted' : 'text-ink'} ${isCurrent ? 'font-semibold' : ''}`}
            >
              {index > 0 && (
                <span aria-hidden className={`h-px w-4 sm:w-8 ${index <= current ? 'bg-accent' : 'bg-line-strong'}`} />
              )}
              <span
                aria-hidden
                className={`flex size-[18px] items-center justify-center rounded-full border ${
                  isDone
                    ? 'border-accent bg-accent text-canvas'
                    : isCurrent
                      ? 'border-accent'
                      : 'border-line-strong'
                }`}
              >
                {isDone ? <Check className="size-3" strokeWidth={3} /> : isCurrent && <span className="size-2 rounded-full bg-accent" />}
              </span>
              {INCIDENT_STATUS[step]}
            </li>
          );
        })}
      </ol>
      {onCorrect && (
        <button type="button" className="link text-[13px]" onClick={onCorrect}>
          Correct status
        </button>
      )}
    </div>
  );
}
