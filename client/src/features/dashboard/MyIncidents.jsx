import { ArrowRight, CircleCheck } from 'lucide-react';
import { Link } from 'react-router';
import { IncidentStatusBadge, SeverityBadge } from '../../components/common/Badges.jsx';
import { SlaRing } from '../../components/common/Sla.jsx';
import { QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useIncidents } from '../incidents/api.js';

/** The one to look at first, large enough to read from across the room. */
const Next = ({ incident }) => (
  <article className="on-deep lit-edge flex flex-wrap items-center gap-x-8 gap-y-6 overflow-hidden rounded-[2rem] p-6 shadow-xl shadow-shade sm:p-8">
    <SlaRing sla={incident.sla} size={156} />
    <div className="min-w-0 flex-1 basis-72">
      <p className={`text-[15px] ${incident.sla.state === 'BREACHED' ? 'text-crit' : 'text-accent'}`}>
        {incident.sla.state === 'BREACHED' ? 'Past its deadline' : 'Your next deadline'}
      </p>
      <h2 className="mt-1.5 text-2xl leading-tight font-semibold tracking-tight sm:text-[28px]">{incident.title}</h2>
      <p className="mt-2 text-muted">
        <span className="font-mono">{incident.incidentNumber}</span> · {incident.service.name}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <SeverityBadge severity={incident.severity} />
        <IncidentStatusBadge value={incident.status} />
      </div>
      <Button variant="primary" className="mt-6" to={`/incidents/${incident.id}`}>
        Open incident
        <ArrowRight className="size-4" aria-hidden />
      </Button>
    </div>
  </article>
);

const Also = ({ incident }) => (
  <li>
    <Link to={`/incidents/${incident.id}`} className="card card-link flex h-full items-center gap-4 p-4">
      <SlaRing sla={incident.sla} size={76} />
      <span className="min-w-0">
        <span className="line-clamp-2 font-medium text-ink">{incident.title}</span>
        <span className="mt-1 block text-[13px] text-muted">{incident.service.name}</span>
        <span className="mt-2 block">
          <SeverityBadge severity={incident.severity} />
        </span>
      </span>
    </Link>
  </li>
);

const Nothing = () => (
  <div className="on-deep lit-edge flex flex-wrap items-center gap-6 rounded-[2rem] p-8 shadow-xl shadow-shade">
    <CircleCheck className="size-16 text-ok" strokeWidth={1.5} aria-hidden />
    <div className="min-w-0 flex-1 basis-72">
      <h2 className="text-2xl font-semibold">Nothing is assigned to you</h2>
      <p className="mt-1.5 text-[15px]">Claim an incident that nobody owns yet, or take a break.</p>
      <Button className="mt-5" to="/incidents?status=ACTIVE&assigneeId=unassigned">
        See incidents without an owner
      </Button>
    </div>
  </div>
);

export function MyIncidents({ user }) {
  const incidents = useIncidents({
    status: 'ACTIVE',
    assigneeId: user.id,
    sortBy: 'slaDeadlineAt',
    sortOrder: 'asc',
    limit: 5,
  });
  return (
    <section aria-label="Your incidents">
      <QueryState query={incidents} loading={<Skeleton rows={6} />}>
        {({ items: [next, ...others] }) =>
          next ? (
            <div className="space-y-4">
              <Next incident={next} />
              {others.length > 0 && (
                <ul className="stagger grid gap-4 sm:grid-cols-2">
                  {others.map((incident) => (
                    <Also key={incident.id} incident={incident} />
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <Nothing />
          )
        }
      </QueryState>
    </section>
  );
}
