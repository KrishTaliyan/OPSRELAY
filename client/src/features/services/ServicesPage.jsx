import { useState } from 'react';
import { Info, Plus, Server } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, HealthBadge } from '../../components/common/Badges.jsx';
import { FilterBar, FilterSelect, SearchInput } from '../../components/common/Filters.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { plural } from '../../utils/format.js';
import { useCan } from '../auth/useCan.js';
import { useServices } from './api.js';
import { ServiceFormDialog } from './ServiceFormDialog.jsx';

const DEFAULTS = { search: '', isActive: '' };

const TILE = { OPERATIONAL: 'bg-ok/14 text-ok', DEGRADED: 'bg-warn/16 text-warn', OUTAGE: 'bg-crit/14 text-crit' };

const ServiceCard = ({ service }) => (
  <li>
    <Link to={`/services/${service.id}`} className="card card-link flex h-full flex-col p-5">
      <span className="flex items-start justify-between gap-3">
        <span
          className={`flex size-11 items-center justify-center rounded-xl ${service.isActive ? TILE[service.health] : 'bg-raised text-muted'}`}
          aria-hidden
        >
          <Server className="size-5" />
        </span>
        {service.isActive ? <HealthBadge value={service.health} /> : <Badge>Retired</Badge>}
      </span>
      <span className="mt-4 text-base font-semibold text-ink">{service.name}</span>
      <span className="mt-1 mb-5 line-clamp-2 text-muted">{service.description}</span>
      <span className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[13px]">
        <Person person={service.owner} fallback="No owner" />
        <span className="text-muted">{plural(service.activeIncidentCount, 'active incident')}</span>
      </span>
    </Link>
  </li>
);

export function HealthExplanation() {
  return (
    <p className="flex gap-2.5 text-[13px] text-muted">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      Health is derived from incidents recorded in OpsRelay, not from live monitoring. An active critical
      incident means outage, an active high or medium one means degraded.
    </p>
  );
}

export function ServicesPage() {
  const can = useCan();
  const [isAdding, setIsAdding] = useState(false);
  const { filters, setFilters, reset, activeCount } = useUrlFilters(DEFAULTS);
  const services = useServices(filters);

  return (
    <>
      <PageHeader
        title="Services"
        description="What the team runs, who owns it, and what is affected right now."
        actions={
          can.administer && (
            <Button variant="primary" icon={Plus} onClick={() => setIsAdding(true)}>
              Add service
            </Button>
          )
        }
      />
      <Panel flush>
        <FilterBar activeCount={activeCount} onReset={reset}>
          <SearchInput
            value={filters.search}
            onChange={(search) => setFilters({ search })}
            placeholder="Search services"
          />
          <FilterSelect
            label="State"
            value={filters.isActive}
            onChange={(isActive) => setFilters({ isActive })}
            options={[
              { value: 'true', label: 'In use' },
              { value: 'false', label: 'Retired' },
            ]}
          />
        </FilterBar>
        <QueryState query={services} loading={<Skeleton rows={5} />}>
          {({ items }) =>
            items.length === 0 ? (
              <EmptyState
                title={activeCount ? 'No services match these filters' : 'No services yet'}
                action={activeCount > 0 && <Button onClick={reset}>Reset filters</Button>}
              >
                {!activeCount && 'Add the first service so incidents can be linked to it.'}
              </EmptyState>
            ) : (
              <ul aria-label="Services" className="stagger grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((service) => (
                  <ServiceCard key={service.id} service={service} />
                ))}
              </ul>
            )
          }
        </QueryState>
      </Panel>
      <div className="mt-4">
        <HealthExplanation />
      </div>
      {isAdding && <ServiceFormDialog onClose={() => setIsAdding(false)} />}
    </>
  );
}
