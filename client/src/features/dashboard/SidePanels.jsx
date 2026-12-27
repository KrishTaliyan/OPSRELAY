import { HeartPulse, ListChecks, Users } from 'lucide-react';
import { Link } from 'react-router';
import { ActionStatusBadge, HealthBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState } from '../../components/feedback/States.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { plural } from '../../utils/format.js';

export const ServiceHealthPanel = ({ services }) => (
  <Panel icon={HeartPulse} title="Service health" description="Derived from recorded incidents, not live monitoring." flush>
    {services.length === 0 ? (
      <EmptyState title="No active services">An administrator can add one to the catalog.</EmptyState>
    ) : (
      <ul className="divide-y divide-line">
        {services.map((service) => (
          <li key={service.id}>
            <Link
              to={`/services/${service.id}`}
              className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-raised/60"
            >
              <span className="min-w-0 truncate font-medium text-ink">{service.name}</span>
              <span className="flex items-center gap-3">
                <span className="text-[13px] text-muted">{plural(service.activeIncidentCount, 'active incident')}</span>
                <HealthBadge value={service.health} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);

export const WorkloadPanel = ({ engineers }) => (
  <Panel icon={Users} title="Who has open work" flush>
    {engineers.length === 0 ? (
      <EmptyState title="Nobody has open work">Assigned incidents and handoff actions are counted here.</EmptyState>
    ) : (
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th scope="col" className="px-5 py-2 font-medium">Engineer</th>
            <th scope="col" className="px-5 py-2 text-right font-medium">Active incidents</th>
            <th scope="col" className="px-5 py-2 text-right font-medium">Open actions</th>
          </tr>
        </thead>
        <tbody>
          {engineers.map((engineer) => (
            <tr key={engineer.id} className="border-b border-line/60 last:border-0">
              <td className="px-5 py-2.5 text-ink">
                <Link to={`/incidents?status=ACTIVE&assigneeId=${engineer.id}`} className="hover:text-accent">
                  <Person person={engineer} />
                </Link>
              </td>
              <td className="px-5 py-2.5 text-right tabular-nums">{engineer.activeIncidents}</td>
              <td className="px-5 py-2.5 text-right tabular-nums">{engineer.openActionItems}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </Panel>
);

export const MyActions = ({ items }) => (
  <Panel icon={ListChecks} title="Your open actions" flush>
    {items.length === 0 ? (
      <EmptyState icon={ListChecks} title="No open actions">
        Tasks assigned to you in a handoff appear here.
      </EmptyState>
    ) : (
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <Link to={`/handoffs/${item.handoff.id}`} className="font-medium text-ink hover:text-accent">
                {item.description}
              </Link>
              <p className="mt-0.5 text-[13px] text-muted">
                {item.handoff.title}
                {item.dueAt && (
                  <>
                    {' '}
                    · Due <RelativeTime value={item.dueAt} />
                  </>
                )}
              </p>
            </div>
            <ActionStatusBadge value={item.status} />
          </li>
        ))}
      </ul>
    )}
  </Panel>
);
