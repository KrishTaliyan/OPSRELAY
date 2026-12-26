import { Link } from 'react-router';
import { SeverityBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { formatDuration } from '../../utils/format.js';
import { useSimilarIncidents } from './api.js';

const SOURCE = {
  POSTMORTEM: 'What fixed it, from the postmortem',
  RESOLUTION_NOTE: 'What fixed it, noted on resolving',
  INVESTIGATION_NOTE: 'Last investigation note',
};

const listFormat = new Intl.ListFormat('en');

/** Resolved incidents that look like this one. Shows nothing when there is nothing to learn from. */
export function SimilarIncidents({ incidentId }) {
  const { data } = useSimilarIncidents(incidentId);
  if (!data?.items.length) return null;

  return (
    <Panel title="Seen before" description="Resolved incidents with something in common, and what helped then." flush>
      <ul className="divide-y divide-line">
        {data.items.map((item) => (
          <li key={item.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <Link to={`/incidents/${item.id}`} className="min-w-0 flex-1 basis-64 font-medium text-ink hover:text-accent">
                {item.title}
              </Link>
              <SeverityBadge severity={item.severity} />
            </div>
            <p className="mt-1 text-[13px] text-muted">
              <span className="font-mono">{item.incidentNumber}</span> · {item.service.name} · Resolved{' '}
              <RelativeTime value={item.resolvedAt} /> in {formatDuration(item.timeToResolveMs)}
            </p>
            {item.fix && (
              <div className="mt-2.5 rounded-md bg-ok/8 p-3">
                <h3 className="text-xs font-normal text-muted">{SOURCE[item.fix.source]}</h3>
                <p className="mt-0.5 line-clamp-4 max-w-prose leading-relaxed break-words text-ink">{item.fix.text}</p>
              </div>
            )}
            <p className="mt-2 text-[13px] text-muted">In common: {listFormat.format(item.reasons)}.</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
