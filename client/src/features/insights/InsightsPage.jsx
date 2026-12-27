import { Repeat } from 'lucide-react';
import { Link } from 'react-router';
import { IncidentStatusBadge, SeverityBadge } from '../../components/common/Badges.jsx';
import { EmptyState, QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { formatDuration } from '../../utils/format.js';
import { useInsights } from './api.js';
import { HourGrid } from './HourGrid.jsx';
import { StatTile } from './StatTile.jsx';

const DEFAULTS = { days: '30' };
const PERIODS = ['30', '90'];

const formatPercent = (ratio) => `${Math.round(ratio * 100)}%`;
const formatTime = (ms) => formatDuration(ms);

const TILES = [
  { key: 'medianAcknowledgeMs', label: 'Time to acknowledge', format: formatTime, better: 'lower', empty: 'Nothing acknowledged yet' },
  { key: 'medianResolveMs', label: 'Time to resolve', format: formatTime, better: 'lower', empty: 'Nothing resolved yet' },
  { key: 'slaMetRatio', label: 'Resolved within SLA', format: formatPercent, better: 'higher', empty: 'Nothing resolved yet' },
  { key: 'medianAcceptMs', label: 'Time to accept a handoff', format: formatTime, better: 'lower', empty: 'No handoff accepted yet' },
  { key: 'continuityRatio', label: 'Handoff questions answered', format: formatPercent, better: 'higher', empty: 'No handoff checked yet' },
  { key: 'reported', label: 'Incidents reported', format: String },
];

const PeriodSwitch = ({ value, onChange }) => (
  <div className="flex rounded-md border border-line p-0.5" role="group" aria-label="Period">
    {PERIODS.map((days) => (
      <button
        key={days}
        type="button"
        aria-pressed={value === days}
        onClick={() => onChange(days)}
        className={`rounded px-3 py-1 text-[13px] ${value === days ? 'bg-raised font-medium text-ink' : 'text-muted hover:text-ink'}`}
      >
        {days} days
      </button>
    ))}
  </div>
);

function ServiceTable({ services }) {
  const max = Math.max(1, ...services.map((service) => service.reported));
  return (
    <Panel title="By service" description="Which services need the most attention." flush>
      {services.length === 0 ? (
        <EmptyState title="No incidents in this period" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-xs whitespace-nowrap text-muted">
                <th scope="col" className="px-4 py-2 font-medium">Service</th>
                <th scope="col" className="w-2/5 px-4 py-2 font-medium">Reported</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Time to resolve</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Within SLA</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-2.5">
                    <Link to={`/services/${service.id}`} className="font-medium text-ink hover:text-accent">
                      {service.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-2.5">
                      <span
                        aria-hidden
                        className="h-2 rounded-r bg-series-created"
                        style={{ width: `${(service.reported / max) * 85}%` }}
                      />
                      <span className="tabular-nums">{service.reported}</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {service.medianResolveMs === null ? '—' : formatTime(service.medianResolveMs)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {service.slaMetRatio === null ? '—' : formatPercent(service.slaMetRatio)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

const PassedAround = ({ incidents }) => (
  <Panel title="Passed from shift to shift" description="Incidents handed over more than once. They may need one owner who stays on them." flush>
    {incidents.length === 0 ? (
      <EmptyState icon={Repeat} title="Nothing is being passed around">
        No incident was handed over twice in this period.
      </EmptyState>
    ) : (
      <ul className="divide-y divide-line">
        {incidents.map((incident) => (
          <li key={incident.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1 basis-64">
              <Link to={`/incidents/${incident.id}`} className="font-medium text-ink hover:text-accent">
                {incident.title}
              </Link>
              <p className="mt-0.5 text-[13px] text-muted">
                <span className="font-mono">{incident.incidentNumber}</span> · Handed over {incident.handoffs} times
              </p>
            </div>
            <SeverityBadge severity={incident.severity} />
            <IncidentStatusBadge value={incident.status} />
          </li>
        ))}
      </ul>
    )}
  </Panel>
);

export function InsightsPage() {
  const { filters, setFilters } = useUrlFilters(DEFAULTS);
  const days = PERIODS.includes(filters.days) ? filters.days : DEFAULTS.days;
  const insights = useInsights(days);

  return (
    <>
      <PageHeader
        title="Insights"
        description="How quickly the team responds, and how well work survives a change of shift. Times are medians."
        actions={<PeriodSwitch value={days} onChange={(value) => setFilters({ days: value })} />}
      />
      <QueryState query={insights}>
        {(data) => (
          <div className={`space-y-4 ${insights.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}`}>
            <dl className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-sm shadow-shade sm:grid-cols-2 lg:grid-cols-3">
              {TILES.map(({ key, ...tile }) => (
                <StatTile
                  key={key}
                  {...tile}
                  value={data.current[key]}
                  previous={data.previous.reported + data.previous.handoffs > 0 ? data.previous[key] : null}
                  days={data.days}
                />
              ))}
            </dl>
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <ServiceTable services={data.services} />
              <HourGrid grid={data.reportedByHour} />
            </div>
            <PassedAround incidents={data.passedAround} />
          </div>
        )}
      </QueryState>
    </>
  );
}
