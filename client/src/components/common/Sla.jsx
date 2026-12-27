import { CircleCheck, Clock, TriangleAlert } from 'lucide-react';
import { useNow } from '../../hooks/useNow.js';
import { SLA_STATE } from '../../lib/options.js';
import { formatDateTime, formatDuration, formatMinutes } from '../../utils/format.js';
import { Badge } from './Badges.jsx';

const TONE = { ON_TRACK: 'ok', AT_RISK: 'warn', BREACHED: 'crit', MET: 'ok' };
const ICON = { ON_TRACK: Clock, AT_RISK: TriangleAlert, BREACHED: TriangleAlert, MET: CircleCheck };
const AT_RISK_RATIO = 0.2;

/**
 * Moves the server's answer forward in time between refreshes. The deadline and the clock both
 * come from the server, which remains the source of truth.
 */
function useLiveSla(sla, intervalMs) {
  const now = useNow(intervalMs);
  if (sla.isResolved) return { state: sla.state, remainingMs: sla.remainingMs };
  const remainingMs = new Date(sla.deadlineAt).getTime() - now;
  const targetMs = sla.targetMinutes * 60_000;
  if (remainingMs <= 0) return { state: 'BREACHED', remainingMs };
  return { state: remainingMs <= targetMs * AT_RISK_RATIO ? 'AT_RISK' : 'ON_TRACK', remainingMs };
}

export function SlaBadge({ sla }) {
  const { state, remainingMs } = useLiveSla(sla, 30_000);
  let detail = '';
  if (!sla.isResolved) detail = remainingMs > 0 ? `${formatDuration(remainingMs)} left` : `${formatDuration(remainingMs)} over`;
  return (
    <Badge tone={TONE[state]} icon={ICON[state]}>
      {SLA_STATE[state]}
      {detail && <span className="font-mono text-[11px] font-normal opacity-85">{detail}</span>}
    </Badge>
  );
}

const BAR = { ON_TRACK: 'bg-ok', AT_RISK: 'bg-warn', BREACHED: 'bg-crit', MET: 'bg-ok' };

const RING = { ON_TRACK: 'text-ok', AT_RISK: 'text-warn', BREACHED: 'text-crit', MET: 'text-ok' };

/** Time left as a ring that empties. A full ring in red means the deadline has passed. */
export function SlaRing({ sla, size = 148 }) {
  const { state, remainingMs } = useLiveSla(sla, 1000);
  const left = Math.min(1, Math.max(0, remainingMs / (sla.targetMinutes * 60_000)));
  const isSmall = size < 100;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className={`size-full -rotate-90 ${RING[state]}`} aria-hidden>
        <circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" strokeWidth="8" opacity="0.18" />
        <circle
          cx="50"
          cy="50"
          r="43"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${(state === 'BREACHED' ? 1 : left) * 100} 100`}
          className="ring-value"
        />
      </svg>
      <p className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight" role="timer">
        <span className={`font-display font-semibold text-ink tabular-nums ${isSmall ? 'text-base' : 'text-xl'}`}>
          {/* Only the largest unit fits in a small ring. */}
          {isSmall ? formatDuration(remainingMs).split(' ')[0] : formatDuration(remainingMs, { seconds: true })}
        </span>
        <span className={`text-muted ${isSmall ? 'text-[10px]' : 'text-xs'}`}>{remainingMs > 0 ? 'left' : 'over'}</span>
      </p>
    </div>
  );
}

export function SlaPanel({ sla, resolvedAt }) {
  const { state, remainingMs } = useLiveSla(sla, 1000);
  const used = Math.min(100, Math.max(0, (1 - remainingMs / (sla.targetMinutes * 60_000)) * 100));

  let caption = 'left before the deadline';
  if (sla.isResolved) caption = remainingMs >= 0 ? 'to spare when resolved' : 'late when resolved';
  else if (remainingMs <= 0) caption = 'past the deadline';

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-3xl font-semibold text-ink tabular-nums" role="timer">
            {formatDuration(remainingMs, { seconds: true })}
          </p>
          <p className="mt-0.5 text-muted">{caption}</p>
        </div>
        <Badge tone={TONE[state]} icon={ICON[state]}>
          {sla.isResolved && 'SLA '}
          {sla.isResolved ? SLA_STATE[state].toLowerCase() : SLA_STATE[state]}
        </Badge>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-raised" aria-hidden>
        <div className={`h-full origin-left animate-grow rounded-full ${BAR[state]}`} style={{ width: `${used}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-muted">Target</dt>
          <dd className="text-ink">{formatMinutes(sla.targetMinutes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Deadline</dt>
          <dd className="text-ink">{formatDateTime(sla.deadlineAt)}</dd>
        </div>
        {resolvedAt && (
          <div>
            <dt className="text-xs text-muted">Resolved</dt>
            <dd className="text-ink">{formatDateTime(resolvedAt)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
