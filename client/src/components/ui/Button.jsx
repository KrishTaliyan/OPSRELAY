import { LoaderCircle } from 'lucide-react';
import { Link } from 'react-router';

const VARIANTS = {
  primary: 'bg-accent text-canvas font-semibold hover:bg-accent/85',
  secondary: 'border border-line-strong bg-raised text-ink hover:border-muted',
  ghost: 'text-soft hover:bg-raised hover:text-ink',
  danger: 'bg-crit text-canvas font-semibold hover:bg-crit/85',
};
const SIZES = { sm: 'h-8 px-2.5 text-[13px]', md: 'h-9 px-3.5 text-sm' };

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
  const classes = `inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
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
    className={`inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    {...props}
  >
    <Icon className="size-4" aria-hidden />
  </button>
);
