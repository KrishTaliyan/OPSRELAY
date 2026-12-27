import { ArrowDown, ArrowUp } from 'lucide-react';

/**
 * One figure and how it moved. `better` says which direction is good: 'lower', 'higher', or
 * nothing for figures such as volume that are neither.
 */
export function StatTile({ label, value, previous, format, better, empty, days }) {
  const hasValue = value !== null;
  const canCompare = hasValue && previous !== null;
  const isHigher = canCompare && value > previous;
  const isSame = canCompare && format(value) === format(previous);
  let tone = 'text-soft';
  if (better) tone = isHigher === (better === 'higher') ? 'text-ok' : 'text-crit';
  const Icon = isHigher ? ArrowUp : ArrowDown;

  return (
    <div className="flex flex-col bg-surface p-5">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-1">
        <span className="font-display text-3xl leading-none font-semibold text-ink">{hasValue ? format(value) : '—'}</span>
        <span className="mt-2 block text-xs text-muted">
          {!hasValue && empty}
          {hasValue && !canCompare && `Nothing to compare in the ${days} days before`}
          {canCompare && isSame && `Same as the ${days} days before`}
          {canCompare && !isSame && (
            <>
              <span className={`inline-flex items-center gap-0.5 font-medium ${tone}`}>
                <Icon className="size-3" aria-hidden />
                {isHigher ? 'Up' : 'Down'}
              </span>{' '}
              from {format(previous)} in the {days} days before
            </>
          )}
        </span>
      </dd>
    </div>
  );
}
