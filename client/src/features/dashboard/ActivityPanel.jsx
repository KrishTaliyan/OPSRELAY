import { Activity } from 'lucide-react';
import { Link } from 'react-router';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { humanizeMessage } from '../../utils/text.js';
import { useActivityFeed } from './api.js';

const PATHS = { incident: 'incidents', handoff: 'handoffs' };

export function ActivityPanel() {
  const feed = useActivityFeed();
  return (
    <Panel icon={Activity} title="Recent activity" flush>
      <QueryState query={feed} loading={<Skeleton rows={6} />}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Nothing recorded yet">Incident and handoff changes appear here.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {items.map(({ id, actor, message, subject, createdAt }) => (
                <li key={id} className="flex gap-3 px-5 py-3">
                  <Avatar name={actor?.name ?? 'Unknown'} />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 break-words text-ink">{humanizeMessage(message)}</p>
                    <p className="mt-0.5 flex min-w-0 flex-wrap gap-x-1.5 text-[13px] text-muted">
                      {actor?.name} ·
                      <Link to={`/${PATHS[subject.kind]}/${subject.id}`} className="link max-w-full truncate">
                        {subject.label}
                      </Link>
                      · <RelativeTime value={createdAt} />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </Panel>
  );
}
