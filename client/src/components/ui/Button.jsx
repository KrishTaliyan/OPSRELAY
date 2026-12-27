import { LoaderCircle } from 'lucide-react';
import { Link } from 'react-router';

const VARIANTS = {
  primary:
    'shine bg-linear-to-br from-accent to-[color-mix(in_oklab,var(--color-accent)_82%,var(--color-relay))] text-canvas font-semibold shadow-md shadow-accent/25 hover:shadow-lg hover:shadow-accent/40 hover:brightness-110',
  secondary: 'border border-line-strong shine bg-surface/55 text-ink shadow-sm shadow-shade hover:border-accent hover:text-accent',
  ghost: 'text-soft hover:bg-raised hover:text-ink',
  danger: 'bg-crit text-canvas font-semibold hover:bg-crit/85',
};
const SIZES = { sm: 'h-8 px-2.5 text-[13px]', md: 'h-9 px-3.5 text-sm', lg: 'h-12 px-6 text-[15px]' };

/** Renders a link when `to` is given, otherwise a button. */
export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  isLoading = false,
  to,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}) {
  const classes = `inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap transition duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  const content = (
    <>
      {isLoading ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
      ) : (
        Icon && <Icon className="size-4" aria-hidden />
      )}
      {children}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled || isLoading} aria-busy={isLoading} {...props}>
      {content}
    </button>
  );
}

export const IconButton = ({ icon: Icon, label, className = '', ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    {...props}
  >
    <Icon className="size-4" aria-hidden />
  </button>
);
