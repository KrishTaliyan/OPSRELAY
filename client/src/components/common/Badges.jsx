import {
  ACTION_STATUS,
  HANDOFF_STATUS,
  HEALTH,
  INCIDENT_STATUS,
  ROLE,
  SEVERITY,
} from '../../lib/options.js';

const SEVERITY_STYLE = {
  CRITICAL: { level: 4, color: 'text-crit' },
  HIGH: { level: 3, color: 'text-high' },
  MEDIUM: { level: 2, color: 'text-warn' },
  LOW: { level: 1, color: 'text-muted' },
};

/** Rising bars, so severity can be compared at a glance without relying on colour. */
export function SeverityBadge({ severity }) {
  const { level, color } = SEVERITY_STYLE[severity];
  return (
    <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap text-ink">
      <svg viewBox="0 0 14 12" className={`h-3 w-3.5 ${color}`} aria-hidden>
        {[1, 2, 3, 4].map((step) => (
          <rect
            key={step}
            x={(step - 1) * 3.7}
            y={12 - step * 3}
            width="2.6"
            height={step * 3}
            rx="0.6"
            fill="currentColor"
            opacity={step <= level ? 1 : 0.25}
          />
        ))}
      </svg>
      {SEVERITY[severity]}
    </span>
  );
}

const TONES = {
  neutral: 'border-line-strong bg-raised text-soft',
  accent: 'border-accent/40 bg-accent/10 text-accent',
  relay: 'border-relay/45 bg-relay/12 text-relay',
  ok: 'border-ok/35 bg-ok/10 text-ok',
  warn: 'border-warn/35 bg-warn/10 text-warn',
  crit: 'border-crit/40 bg-crit/10 text-crit',
};

export const Badge = ({ tone = 'neutral', icon: Icon, children }) => (
  <span
    className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}
  >
    {Icon ? <Icon className="size-3" aria-hidden /> : <span className="size-1.5 rounded-full bg-current" aria-hidden />}
    {children}
  </span>
);

const createBadge = (labels, tones) =>
  function ValueBadge({ value }) {
    return <Badge tone={tones[value]}>{labels[value] ?? value}</Badge>;
  };

export const IncidentStatusBadge = createBadge(INCIDENT_STATUS, {
  OPEN: 'crit',
  ACKNOWLEDGED: 'warn',
  INVESTIGATING: 'accent',
  MONITORING: 'relay',
  RESOLVED: 'ok',
});

export const HandoffStatusBadge = createBadge(HANDOFF_STATUS, {
  DRAFT: 'neutral',
  PUBLISHED: 'warn',
  ACKNOWLEDGED: 'accent',
  COMPLETED: 'ok',
});

export const ActionStatusBadge = createBadge(ACTION_STATUS, {
  PENDING: 'neutral',
  IN_PROGRESS: 'accent',
  COMPLETED: 'ok',
});

export const HealthBadge = createBadge(HEALTH, { OPERATIONAL: 'ok', DEGRADED: 'warn', OUTAGE: 'crit' });
export const RoleBadge = createBadge(ROLE, { ADMIN: 'relay', ENGINEER: 'accent', VIEWER: 'neutral' });
