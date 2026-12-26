import { Avatar } from '../../components/ui/Avatar.jsx';
import { formatDateTime, formatDuration } from '../../utils/format.js';

const Engineer = ({ label, person, align = '' }) => (
  <div className={`flex min-w-0 items-center gap-3 ${align}`}>
    <Avatar name={person.name} size="lg" />
    <div className="min-w-0">
      <p className="text-xs text-muted">{label}</p>
      <p className="truncate font-semibold text-ink">{person.name}</p>
    </div>
  </div>
);

/** Who hands over to whom, and for which shift. The line is solid once responsibility has moved. */
export function HandoffRoute({ handoff }) {
  const { shiftStartAt, shiftEndAt, status } = handoff;
  const isAccepted = status === 'ACKNOWLEDGED' || status === 'COMPLETED';
  return (
    <div className="grid items-center gap-x-5 gap-y-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[auto_minmax(8rem,1fr)_auto]">
      <Engineer label="Outgoing" person={handoff.outgoingEngineer} />
      <div className="text-center text-[13px]">
        <p className="text-ink">
          {formatDateTime(shiftStartAt)} – {formatDateTime(shiftEndAt)}
        </p>
        <svg viewBox="0 0 200 10" preserveAspectRatio="none" className="my-1.5 hidden h-2.5 w-full sm:block" aria-hidden>
          <line
            x1="0"
            y1="5"
            x2="200"
            y2="5"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeDasharray={isAccepted ? undefined : '5 5'}
            className={isAccepted ? 'stroke-accent' : 'stroke-line-strong'}
          />
        </svg>
        <p className="text-muted">
          {formatDuration(new Date(shiftEndAt) - new Date(shiftStartAt))} shift ·{' '}
          {isAccepted ? 'responsibility accepted' : 'not accepted yet'}
        </p>
      </div>
      <Engineer label="Incoming" person={handoff.incomingEngineer} />
    </div>
  );
}
