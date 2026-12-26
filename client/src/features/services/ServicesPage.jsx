import { useState } from 'react';
import { Info, Plus } from 'lucide-react';
import { Badge, HealthBadge } from '../../components/common/Badges.jsx';
import { DataTable } from '../../components/common/DataTable.jsx';
import { FilterBar, FilterSelect, SearchInput } from '../../components/common/Filters.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { formatDate } from '../../utils/format.js';
import { useCan } from '../auth/useCan.js';
import { useServices } from './api.js';
import { ServiceFormDialog } from './ServiceFormDialog.jsx';

const DEFAULTS = { search: '', isActive: '' };

const COLUMNS = [
  {
    key: 'name',
    header: 'Service',
    primary: true,
    cell: (row) => row.name,
  },
  {
    key: 'health',
    header: 'Health',
    cell: (row) => (row.isActive ? <HealthBadge value={row.health} /> : <Badge>Retired</Badge>),
  },
  { key: 'incidents', header: 'Active incidents', cell: (row) => <span className="tabular-nums">{row.activeIncidentCount}</span> },
  { key: 'owner', header: 'Owner', cell: (row) => <Person person={row.owner} fallback="No owner" /> },
  {
    key: 'description',
    header: 'Description',
    cell: (row) => <span className="line-clamp-2 text-muted lg:max-w-md">{row.description}</span>,
  },
  { key: 'updated', header: 'Updated', cell: (row) => <span className="whitespace-nowrap">{formatDate(row.updatedAt)}</span> },
];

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
              <DataTable caption="Services" columns={COLUMNS} rows={items} getHref={(row) => `/services/${row.id}`} />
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
