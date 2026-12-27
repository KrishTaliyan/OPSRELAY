import { useId } from 'react';

/** A titled section of a page. */
export function Panel({ title, description, icon: Icon, actions, children, className = '', flush = false }) {
  const id = useId();
  return (
    <section
      aria-labelledby={title ? id : undefined}
      className={`card min-w-0 overflow-clip ${className}`}
    >
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-4">
          <div className={`min-w-0 ${Icon ? 'grid grid-cols-[auto_1fr] items-center gap-x-3' : ''}`}>
            {Icon && (
              <span className={`flex size-9 items-center justify-center rounded-xl bg-accent/12 text-accent ${description ? 'row-span-2' : ''}`} aria-hidden>
                <Icon className="size-[18px]" />
              </span>
            )}
            <h2 id={id} className="text-[15px] font-semibold">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

/** Label and value pairs. */
export const Facts = ({ items, className = '' }) => (
  <dl className={`grid gap-x-6 gap-y-3.5 ${className}`}>
    {items.map(([label, value]) => (
      <div key={label} className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="mt-0.5 break-words text-ink">{value}</dd>
      </div>
    ))}
  </dl>
);
