import { OctagonAlert, StepForward } from 'lucide-react';
import { Link } from 'react-router';
import { IncidentStatusBadge, SeverityBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { ENVIRONMENT, INCIDENT_STATUS, SEVERITY } from '../../lib/options.js';
import { formatDateTime } from '../../utils/format.js';

/** What is different on the live incident compared with the snapshot. */
function describeChanges(snapshot) {
  const { current } = snapshot;
  if (!current) return [];
  const changes = [];
  if (current.status !== snapshot.status) changes.push(`status is ${INCIDENT_STATUS[current.status]}`);
  if (current.severity !== snapshot.severity) changes.push(`severity is ${SEVERITY[current.severity]}`);
  if (current.assigneeName !== snapshot.assigneeName) {
    changes.push(current.assigneeName ? `assigned to ${current.assigneeName}` : 'no longer assigned');
  }
  return changes;
}

const Note = ({ label, children }) => (
  <div>
    <h4 className="text-xs text-muted">{label}</h4>
    <p className="mt-0.5 max-w-prose leading-relaxed break-words whitespace-pre-wrap text-ink">{children}</p>
  </div>
);

export function SnapshotCard({ snapshot, footer }) {
  const changes = describeChanges(snapshot);
  const { latestNote, investigationContext, blocker, nextAction } = snapshot;
  const showsLatestNote = latestNote && latestNote.content !== investigationContext;

  return (
    <article className="border-b border-line p-4 last:border-0">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="min-w-0 flex-1 basis-64 text-[15px] font-semibold">
          <Link to={`/incidents/${snapshot.incidentId}`} className="hover:text-accent">
            {snapshot.title}
          </Link>
        </h3>
        <div className="flex items-center gap-3">
          <SeverityBadge severity={snapshot.severity} />
          <IncidentStatusBadge value={snapshot.status} />
        </div>
      </header>
      <p className="mt-1 text-[13px] text-muted">
        <span className="font-mono">{snapshot.incidentNumber}</span> · {snapshot.serviceName} ·{' '}
        {ENVIRONMENT[snapshot.environment]} ·{' '}
        {snapshot.assigneeName ? `Assigned to ${snapshot.assigneeName}` : 'Unassigned'} · Last update{' '}
        {formatDateTime(snapshot.lastUpdatedAt)}
      </p>

      <div className="mt-3.5 space-y-3">
        {investigationContext && <Note label="Investigation so far">{investigationContext}</Note>}
        {showsLatestNote && (
          <Note label={`Latest note, by ${latestNote.authorName} on ${formatDateTime(latestNote.createdAt)}`}>
            {latestNote.content}
          </Note>
        )}
        {(blocker || nextAction) && (
          <div className="grid gap-2 sm:grid-cols-2">
            {blocker && (
              <div className="flex gap-2.5 rounded-md bg-crit/8 p-3">
                <OctagonAlert className="mt-0.5 size-4 shrink-0 text-crit" aria-hidden />
                <Note label="Blocked by">{blocker}</Note>
              </div>
            )}
            {nextAction && (
              <div className="flex gap-2.5 rounded-md bg-accent/8 p-3">
                <StepForward className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                <Note label="Do next">{nextAction}</Note>
              </div>
            )}
          </div>
        )}
      </div>

      {changes.length > 0 && (
        <p className="mt-3 text-[13px] text-muted">
          <span className="font-medium text-soft">Since this handoff:</span> {changes.join(', ')} (updated{' '}
          <RelativeTime value={snapshot.current.updatedAt} />
          ).{' '}
          <Link to={`/incidents/${snapshot.incidentId}`} className="link">
            Open live incident
          </Link>
        </p>
      )}
      {footer}
    </article>
  );
}
