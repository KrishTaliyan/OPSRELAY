import { CircleCheck, Server, ShieldCheck, Siren, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { HealthBadge, SeverityBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState, QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { plural } from '../../utils/format.js';
import { ActivityPanel } from './ActivityPanel.jsx';
import { TrendChart } from './Charts.jsx';

/** What each status means to someone who does not work on incidents. */
const PROGRESS = {
  OPEN: 'Reported, waiting for an engineer',
  ACKNOWLEDGED: 'An engineer has picked it up',
  INVESTIGATING: 'Being investigated now',
  MONITORING: 'Fix in place, being watched',
};
const TEXT = { OPERATIONAL: 'text-ok', DEGRADED: 'text-warn', OUTAGE: 'text-crit' };
const TILE = { OPERATIONAL: 'bg-ok/14 text-ok', DEGRADED: 'bg-warn/16 text-warn', OUTAGE: 'bg-crit/14 text-crit' };
const DOT = { OPERATIONAL: 'bg-ok', DEGRADED: 'bg-warn', OUTAGE: 'bg-crit' };

/** How many services work, as a ring with one segment for each. */
function ServicesRing({ services }) {
  const working = services.filter((service) => service.health === 'OPERATIONAL').length;
  const share = 100 / services.length;
  return (
    <div className="relative size-40 shrink-0" aria-hidden>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        {services.map(({ id, health }, index) => (
          <circle
            key={id}
            cx="50"
            cy="50"
            r="43"
            fill="none"
            stroke="currentColor"
            strokeWidth="9"
            pathLength="100"
            strokeDasharray={`${share - (services.length > 1 ? 2 : 0)} 100`}
            strokeDashoffset={-index * share}
            className={`ring-value ${TEXT[health]}`}
          />
        ))}
      </svg>
      <p className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
        <span className="font-display text-3xl font-semibold text-ink">
          {working}/{services.length}
        </span>
        <span className="text-xs text-muted">working</span>
      </p>
    </div>
  );
}

function Verdict({ services, kpis }) {
  const affected = services.filter((service) => service.health !== 'OPERATIONAL');
  const Icon = affected.length ? TriangleAlert : CircleCheck;
  return (
    <section className="on-deep lit-edge flex flex-wrap items-center gap-x-8 gap-y-6 overflow-hidden rounded-[2rem] p-6 shadow-xl shadow-shade sm:p-8">
      {services.length > 0 && <ServicesRing services={services} />}
      <div className="min-w-0 flex-1 basis-72">
        <Icon className={`size-7 ${affected.length ? 'text-warn' : 'text-ok'}`} aria-hidden />
        <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
          {affected.length
            ? `${affected.length} of ${plural(services.length, 'service')} ${affected.length === 1 ? 'has' : 'have'} a problem`
            : 'All services are working'}
        </h2>
        <p className="mt-3 text-base">
          {kpis.activeIncidents === 0
            ? 'No incidents are open.'
            : `${plural(kpis.activeIncidents, 'incident')} open, ${kpis.slaBreaches} past the deadline.`}
        </p>
      </div>
    </section>
  );
}

const ServiceCard = ({ service }) => (
  <li>
    <Link
      to={`/services/${service.id}`}
      className="card card-link flex h-full flex-col gap-5 p-5"
    >
      <span className="flex items-start justify-between gap-3">
        <span className={`flex size-11 items-center justify-center rounded-xl ${TILE[service.health]}`} aria-hidden>
          <Server className="size-5" />
        </span>
        <span className="relative mt-1.5 flex size-2.5 shrink-0" aria-hidden>
          {service.health !== 'OPERATIONAL' && (
            <span className={`absolute inset-0 animate-beacon rounded-full ${DOT[service.health]}`} />
          )}
          <span className={`size-2.5 rounded-full ${DOT[service.health]}`} />
        </span>
      </span>
      <span className="mt-auto">
        <span className="block text-base font-semibold text-ink">{service.name}</span>
        <span className="mt-0.5 mb-3 block text-[13px] text-muted">
          {plural(service.activeIncidentCount, 'active incident')}
        </span>
        <HealthBadge value={service.health} />
      </span>
    </Link>
  </li>
);

const OpenProblems = ({ incidents }) => (
  <Panel
    icon={Siren}
    title="Open incidents"
    description="Most severe first."
    flush
    actions={
      <Link to="/incidents?status=ACTIVE" className="link">
        View all
      </Link>
    }
  >
    {incidents.length === 0 ? (
      <EmptyState icon={ShieldCheck} title="No open incidents">
        Everything reported so far has been resolved.
      </EmptyState>
    ) : (
      <ul className="divide-y divide-line">
        {incidents.map((incident) => (
          <li key={incident.id}>
            <Link
              to={`/incidents/${incident.id}`}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-5 py-4 transition-[background-color,box-shadow] hover:bg-accent/7 hover:shadow-[inset_3px_0_var(--color-accent)]"
            >
              <span className="min-w-0 basis-64 grow">
                <span className="block font-medium text-ink">{incident.title}</span>
                <span className="mt-0.5 block text-[13px] text-muted">
                  {incident.service.name} · {PROGRESS[incident.status]} · Started{' '}
                  <RelativeTime value={incident.createdAt} />
                </span>
              </span>
              <SeverityBadge severity={incident.severity} />
            </Link>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);

/** A viewer's home page: is everything working, and if not, is someone on it? */
export const StatusHome = ({ overview, days, onDaysChange }) => (
  <>
    <PageHeader title="Service status" description="What is working, what is not, and what is being done about it." />
    <QueryState query={overview}>
      {(data) => (
        <div className="stagger space-y-5">
          <Verdict services={data.services} kpis={data.kpis} />
          <ul aria-label="Services" className="stagger grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
            {data.services.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </ul>
          <OpenProblems incidents={data.activeIncidents} />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <TrendChart data={data.charts.trend} days={days} onDaysChange={onDaysChange} className="" />
            <ActivityPanel />
          </div>
        </div>
      )}
    </QueryState>
  </>
);
