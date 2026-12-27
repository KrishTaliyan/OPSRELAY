import { CircleAlert, Inbox, LoaderCircle, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

export const PageLoader = ({ label = 'Loading' }) => (
  <div role="status" className="flex min-h-60 items-center justify-center gap-2.5 text-muted">
    <LoaderCircle className="size-5 animate-spin" aria-hidden />
    {label}…
  </div>
);

export const Skeleton = ({ rows = 5 }) => (
  <div role="status" aria-label="Loading" className="space-y-3 p-4">
    {Array.from({ length: rows }, (_, index) => (
      <div
        key={index}
        className="shimmer h-6 rounded-lg"
        style={{ width: `${100 - (index % 3) * 12}%` }}
      />
    ))}
  </div>
);

export const EmptyState = ({ icon: Icon = Inbox, title, children, action }) => (
  <div className="flex flex-col items-center px-6 py-10 text-center">
    <span className="float flex size-14 items-center justify-center rounded-2xl bg-accent/14 text-accent" aria-hidden>
      <Icon className="size-6" />
    </span>
    <p className="mt-4 font-medium text-ink">{title}</p>
    {children && <p className="mt-1 max-w-sm text-muted">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState = ({ error, onRetry }) => (
  <div role="alert" className="flex flex-col items-center px-6 py-10 text-center">
    <CircleAlert className="size-6 text-crit" aria-hidden />
    <p className="mt-3 font-medium text-ink">
      {error.status === 404 ? 'This record does not exist' : 'This could not be loaded'}
    </p>
    <p className="mt-1 max-w-sm text-muted">{error.message}</p>
    {onRetry && error.status !== 404 && (
      <Button className="mt-4" icon={RotateCcw} onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

/**
 * Renders the loading, error or loaded state of a query. When a background refresh fails, the
 * data already on screen stays visible.
 */
export function QueryState({ query, loading = <PageLoader />, children }) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  return loading;
}

export const FormAlert = ({ children }) => (
  <div role="alert" className="rounded-md border border-crit/40 bg-crit/10 px-3 py-2.5 text-crit">
    {children}
  </div>
);

/**
 * Waits for several queries. Forms use this because a native select cannot show its saved value
 * until the matching option exists.
 */
export function QueriesState({ queries, children }) {
  const failed = queries.find((query) => query.isError && query.data === undefined);
  if (failed) return <ErrorState error={failed.error} onRetry={failed.refetch} />;
  if (queries.some((query) => query.data === undefined)) return <PageLoader />;
  return children(...queries.map((query) => query.data));
}
