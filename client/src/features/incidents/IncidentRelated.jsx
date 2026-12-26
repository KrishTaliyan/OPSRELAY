import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, HandoffStatusBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { formatDateTime } from '../../utils/format.js';

const Empty = ({ children }) => <p className="p-4 text-muted">{children}</p>;

export const RelatedHandoffs = ({ handoffs }) => (
  <Panel title="Shift handoffs" flush>
    {handoffs.length === 0 ? (
      <Empty>This incident has not been part of a handoff yet.</Empty>
    ) : (
      <ul className="divide-y divide-line">
        {handoffs.map((handoff) => (
          <li key={handoff.id} className="px-4 py-3">
            <Link to={`/handoffs/${handoff.id}`} className="font-medium text-ink hover:text-accent">
              {handoff.title}
            </Link>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-muted">
              <HandoffStatusBadge value={handoff.status} />
              <span className="inline-flex items-center gap-1">
                {handoff.outgoingEngineer.name}
                <ArrowRight className="size-3" aria-label="to" />
                {handoff.incomingEngineer.name}
              </span>
              <span>{formatDateTime(handoff.shiftEndAt)}</span>
            </div>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);

export const RelatedRunbooks = ({ runbooks }) => (
  <Panel title="Runbooks for this service" flush>
    {runbooks.length === 0 ? (
      <Empty>No runbook covers this service yet.</Empty>
    ) : (
      <ul className="divide-y divide-line">
        {runbooks.map((runbook) => (
          <li key={runbook.id} className="px-4 py-3">
            <Link to={`/runbooks/${runbook.id}`} className="font-medium text-ink hover:text-accent">
              {runbook.title}
            </Link>
            <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{runbook.description}</p>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);

export function RelatedPostmortem({ incident }) {
  const { postmortem, status } = incident;
  return (
    <Panel title="Postmortem" flush>
      {postmortem ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <Link to={`/incidents/${incident.id}/postmortem`} className="font-medium text-ink hover:text-accent">
              Read the postmortem
            </Link>
            <p className="mt-0.5 text-[13px] text-muted">
              Updated <RelativeTime value={postmortem.updatedAt} />
            </p>
          </div>
          <Badge tone={postmortem.status === 'COMPLETED' ? 'ok' : 'neutral'}>
            {postmortem.status === 'COMPLETED' ? 'Completed' : 'Draft'}
          </Badge>
        </div>
      ) : (
        <Empty>
          {status === 'RESOLVED'
            ? 'Not written yet.'
            : 'Can be written once the incident is resolved.'}
        </Empty>
      )}
    </Panel>
  );
}
