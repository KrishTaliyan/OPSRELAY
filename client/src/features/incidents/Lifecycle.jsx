import { Check } from 'lucide-react';
import { INCIDENT_STATUS } from '../../lib/options.js';

const STEPS = Object.keys(INCIDENT_STATUS);

/** Where the incident is in its lifecycle, and what is left. */
export function Lifecycle({ status, onCorrect }) {
  const current = STEPS.indexOf(status);
  return (
    <div className="card flex flex-wrap items-center gap-x-6 gap-y-4 px-5 py-5">
      <ol className="isolate grid min-w-0 flex-1 grid-cols-5" aria-label="Lifecycle">
        {STEPS.map((step, index) => {
          const isDone = index < current || status === 'RESOLVED';
          const isCurrent = index === current;
          return (
            <li
              key={step}
              aria-current={isCurrent ? 'step' : undefined}
              className={`relative flex flex-col items-center gap-2 text-center text-[11px] sm:text-[13px] ${
                index > current ? 'text-muted' : 'text-ink'
              } ${isCurrent ? 'font-semibold' : ''}`}
            >
              {index > 0 && (
                <span
                  aria-hidden
                  className={`absolute top-[15px] right-1/2 h-1 w-full ${index <= current ? 'bg-accent' : 'bg-line'}`}
                />
              )}
              <span
                aria-hidden
                className={`relative z-10 flex size-8 items-center justify-center rounded-full border-2 ${
                  isDone
                    ? 'border-accent bg-accent text-canvas'
                    : isCurrent
                      ? 'border-accent bg-surface'
                      : 'border-line-strong bg-surface'
                }`}
              >
                {isDone && <Check className="size-4" strokeWidth={3} />}
                {!isDone && isCurrent && (
                  <>
                    <span className="absolute size-3 animate-beacon rounded-full bg-accent" />
                    <span className="size-3 rounded-full bg-accent" />
                  </>
                )}
              </span>
              <span className="max-w-full truncate px-0.5">{INCIDENT_STATUS[step]}</span>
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
