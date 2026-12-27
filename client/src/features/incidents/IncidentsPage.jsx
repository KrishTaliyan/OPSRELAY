import { Download, Plus, SearchX } from 'lucide-react';
import { DataTable, Pagination } from '../../components/common/DataTable.jsx';
import { FilterBar, FilterSelect, SearchInput } from '../../components/common/Filters.jsx';
import { incidentColumns } from '../../components/common/incidentColumns.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import {
  ENVIRONMENT,
  INCIDENT_STATUS,
  SEVERITY,
  SLA_STATE,
  toOptions,
  toPersonOptions,
} from '../../lib/options.js';
import { useSession } from '../auth/api.js';
import { useCan } from '../auth/useCan.js';
import { useServiceOptions } from '../services/api.js';
import { useOperators } from '../team/api.js';
import { useDownloadIncidents, useIncidents } from './api.js';

const DEFAULTS = {
  search: '',
  severity: '',
  status: '',
  serviceId: '',
  environment: '',
  assigneeId: '',
  sla: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  page: '1',
};

const STATUS_OPTIONS = [{ value: 'ACTIVE', label: 'All active' }, ...toOptions(INCIDENT_STATUS)];

const { title, severity, status, sla, service, assignee, created, updated } = incidentColumns;
const COLUMNS = [{ ...title, sortKey: 'title' }, severity, status, sla, service, assignee, created, updated];

/** One-click views. Engineers get their own work, viewers get what is going wrong. */
function QuickViews({ filters, onChange }) {
  const { data: user } = useSession();
  const can = useCan();
  const views = [
    ['Everything', {}],
    ['All active', { status: 'ACTIVE' }],
    ...(can.operate
      ? [
          ['Assigned to me', { status: 'ACTIVE', assigneeId: user.id }],
          ['Without an owner', { status: 'ACTIVE', assigneeId: 'unassigned' }],
        ]
      : []),
    ['Past deadline', { status: 'ACTIVE', sla: 'BREACHED' }],
    ['Resolved', { status: 'RESOLVED' }],
  ];
  return (
    <div role="group" aria-label="Quick views" className="mb-4 flex flex-wrap gap-2">
      {views.map(([label, view]) => {
        const target = { status: '', assigneeId: '', sla: '', ...view };
        const isActive = Object.keys(target).every((key) => filters[key] === target[key]);
        return (
          <button
            key={label}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(target)}
            className={`h-8 rounded-full border px-3.5 text-[13px] font-medium transition duration-150 active:scale-95 ${
              isActive
                ? 'border-transparent bg-linear-to-r from-accent to-relay text-canvas shadow-md shadow-accent/30'
                : 'border-line-strong bg-surface/45 text-soft hover:-translate-y-0.5 hover:border-accent hover:text-ink'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function IncidentsPage() {
  const can = useCan();
  const { filters, setFilters, reset, activeCount } = useUrlFilters(DEFAULTS);
  const incidents = useIncidents(filters);
  const download = useDownloadIncidents();
  const serviceOptions = useServiceOptions();
  const { data: operators } = useOperators();
  const set = (key) => (value) => setFilters({ [key]: value });

  const reportButton = can.operate && (
    <Button variant="primary" icon={Plus} to="/incidents/new">
      Report incident
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Incidents"
        description="Everything the team has reported, with its owner and SLA."
        actions={
          <>
            <Button
              icon={Download}
              onClick={() => download.mutate(filters)}
              disabled={!incidents.data?.items.length}
              isLoading={download.isPending}
            >
              Download CSV
            </Button>
            {reportButton}
          </>
        }
      />
      <QuickViews filters={filters} onChange={setFilters} />
      <Panel flush>
        <FilterBar activeCount={activeCount} onReset={reset}>
          <SearchInput
            value={filters.search}
            onChange={set('search')}
            placeholder="Search by ID, title or tag"
          />
          <FilterSelect label="Status" value={filters.status} onChange={set('status')} options={STATUS_OPTIONS} />
          <FilterSelect label="Severity" value={filters.severity} onChange={set('severity')} options={toOptions(SEVERITY)} />
          <FilterSelect label="SLA" value={filters.sla} onChange={set('sla')} options={toOptions(SLA_STATE)} />
          <FilterSelect label="Service" value={filters.serviceId} onChange={set('serviceId')} options={serviceOptions} />
          <FilterSelect
            label="Environment"
            value={filters.environment}
            onChange={set('environment')}
            options={toOptions(ENVIRONMENT)}
          />
          <FilterSelect
            label="Assignee"
            value={filters.assigneeId}
            onChange={set('assigneeId')}
            options={[{ value: 'unassigned', label: 'Unassigned' }, ...toPersonOptions(operators)]}
          />
        </FilterBar>

        <QueryState query={incidents} loading={<Skeleton rows={8} />}>
          {({ items, pagination }) =>
            items.length === 0 ? (
              <EmptyState
                icon={activeCount ? SearchX : undefined}
                title={activeCount ? 'No incidents match these filters' : 'No incidents yet'}
                action={activeCount ? <Button onClick={reset}>Reset filters</Button> : reportButton}
              >
                {activeCount
                  ? 'Remove a filter or search for something else.'
                  : 'Report the first one to start tracking its owner, progress and SLA.'}
              </EmptyState>
            ) : (
              <div className={incidents.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
                <DataTable
                  caption="Incidents"
                  columns={COLUMNS}
                  rows={items}
                  getHref={(row) => `/incidents/${row.id}`}
                  sort={filters}
                  onSort={setFilters}
                />
                <Pagination pagination={pagination} onPage={(page) => setFilters({ page })} noun="incident" />
              </div>
            )
          }
        </QueryState>
      </Panel>
    </>
  );
}
