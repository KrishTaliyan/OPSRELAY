import { useState } from 'react';
import { IncidentStatusBadge, SeverityBadge } from '../../components/common/Badges.jsx';
import { Pagination } from '../../components/common/DataTable.jsx';
import { FilterSelect, SearchInput } from '../../components/common/Filters.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { SEVERITY, toOptions } from '../../lib/options.js';
import { useIncidents } from '../incidents/api.js';
import { useServiceOptions } from '../services/api.js';

const NO_FILTERS = { search: '', severity: '', serviceId: '', page: 1 };

/** Searches unresolved incidents on the server and toggles them in or out of the handoff. */
export function IncidentPicker({ selectedIds, onToggle }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const serviceOptions = useServiceOptions();
  const incidents = useIncidents({
    ...filters,
    status: 'ACTIVE',
    sortBy: 'severity',
    sortOrder: 'desc',
    limit: 8,
  });
  const set = (key) => (value) => setFilters((current) => ({ ...current, page: 1, [key]: value }));

  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div className="flex flex-wrap gap-2 border-b border-line p-2.5">
        <SearchInput value={filters.search} onChange={set('search')} placeholder="Search unresolved incidents" />
        <FilterSelect label="Severity" value={filters.severity} onChange={set('severity')} options={toOptions(SEVERITY)} />
        <FilterSelect label="Service" value={filters.serviceId} onChange={set('serviceId')} options={serviceOptions} />
      </div>
      <QueryState query={incidents} loading={<Skeleton rows={5} />}>
        {({ items, pagination }) =>
          items.length === 0 ? (
            <EmptyState title="No unresolved incidents found">Try a different search or filter.</EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-line">
                {items.map((incident) => (
                  <li key={incident.id}>
                    <label className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 hover:bg-raised/60 has-checked:bg-accent/8">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 accent-accent"
                        checked={selectedIds.has(incident.id)}
                        onChange={() => onToggle(incident)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                          <span className="min-w-0 flex-1 basis-56 font-medium text-ink">{incident.title}</span>
                          <span className="flex items-center gap-3">
                            <SeverityBadge severity={incident.severity} />
                            <IncidentStatusBadge value={incident.status} />
                          </span>
                        </span>
                        <span className="mt-1 block text-[13px] text-muted">
                          <span className="font-mono">{incident.incidentNumber}</span> · {incident.service.name} ·{' '}
                          {incident.assignee?.name ?? 'Unassigned'} · Updated{' '}
                          <RelativeTime value={incident.updatedAt} />
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {pagination.totalPages > 1 && (
                <Pagination
                  pagination={pagination}
                  noun="incident"
                  onPage={(page) => setFilters((current) => ({ ...current, page }))}
                />
              )}
            </>
          )
        }
      </QueryState>
    </div>
  );
}
