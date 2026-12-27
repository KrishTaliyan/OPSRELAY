import { ArrowRight, ArrowRightLeft } from 'lucide-react';
import { Link } from 'react-router';
import { HandoffStatusBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState } from '../../components/feedback/States.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { plural } from '../../utils/format.js';

const Route = ({ handoff }) => (
  <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
    {handoff.outgoingEngineer.name}
    <ArrowRight className="size-3" aria-label="to" />
    {handoff.incomingEngineer.name}
  </span>
);

const Group = ({ title, children }) => (
  <div className="border-t border-line px-5 py-3 first:border-0">
    <h3 className="mb-2 text-xs font-medium text-muted">{title}</h3>
    <ul className="space-y-3">{children}</ul>
  </div>
);

export function HandoffAttention({ handoffs }) {
  const { incoming, awaiting, recentlyPublished } = handoffs;
  const incomingIds = new Set(incoming.map((handoff) => handoff.id));
  const others = awaiting.filter((handoff) => !incomingIds.has(handoff.id));
  const awaitingIds = new Set(awaiting.map((handoff) => handoff.id));
  const recent = recentlyPublished.filter((handoff) => !awaitingIds.has(handoff.id));
  const isEmpty = !incoming.length && !others.length && !recent.length;

  return (
    <Panel
      icon={ArrowRightLeft}
      title="Shift handoffs"
      flush
      actions={
        <Link to="/handoffs" className="link">
          View all
        </Link>
      }
    >
      {isEmpty && (
        <EmptyState icon={ArrowRightLeft} title="No handoffs yet">
          Published handoffs appear here until the incoming engineer acknowledges them.
        </EmptyState>
      )}
      {incoming.length > 0 && (
        <Group title="Waiting for you">
          {incoming.map((handoff) => (
            <li key={handoff.id} className="rounded-xl border border-warn/40 bg-warn/8 p-4">
              <p className="font-medium text-ink">{handoff.title}</p>
              <p className="mt-1 text-[13px] text-muted">
                From {handoff.outgoingEngineer.name} · {plural(handoff.incidentCount, 'incident')} ·{' '}
                {plural(handoff.openActionItemCount, 'open action')}
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-2.5"
                to={`/handoffs/${handoff.id}/acknowledge`}
              >
                Review and acknowledge
              </Button>
            </li>
          ))}
        </Group>
      )}
      {others.length > 0 && (
        <Group title="Waiting for someone else">
          {others.map((handoff) => (
            <li key={handoff.id}>
              <Link to={`/handoffs/${handoff.id}`} className="font-medium text-ink hover:text-accent">
                {handoff.title}
              </Link>
              <Route handoff={handoff} />
              <span className="text-[13px] text-muted">
                Published <RelativeTime value={handoff.publishedAt} />
              </span>
            </li>
          ))}
        </Group>
      )}
      {recent.length > 0 && (
        <Group title="Recently handed over">
          {recent.map((handoff) => (
            <li key={handoff.id}>
              <Link to={`/handoffs/${handoff.id}`} className="font-medium text-ink hover:text-accent">
                {handoff.title}
              </Link>
              <Route handoff={handoff} />
              <span className="mt-1.5 flex items-center gap-2 text-[13px] text-muted">
                <HandoffStatusBadge value={handoff.status} />
                {handoff.openActionItemCount > 0 && plural(handoff.openActionItemCount, 'open action')}
              </span>
            </li>
          ))}
        </Group>
      )}
    </Panel>
  );
}
