import { BookOpen, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '../../components/common/Badges.jsx';
import { Pagination } from '../../components/common/DataTable.jsx';
import { FilterBar, FilterSelect, SearchInput } from '../../components/common/Filters.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { formatDate } from '../../utils/format.js';
import { useCan } from '../auth/useCan.js';
import { useServiceOptions } from '../services/api.js';
import { useRunbooks } from './api.js';

const DEFAULTS = { search: '', serviceId: '', page: '1' };

export function RunbooksPage() {
  const can = useCan();
  const { filters, setFilters, reset, activeCount } = useUrlFilters(DEFAULTS);
  const runbooks = useRunbooks(filters);
  const serviceOptions = useServiceOptions();

  return (
    <>
      <PageHeader
        title="Runbooks"
        description="Step-by-step procedures for known problems."
        actions={
          can.administer && (
            <Button variant="primary" icon={Plus} to="/runbooks/new">
              Write runbook
            </Button>
          )
        }
      />
      <Panel flush>
        <FilterBar activeCount={activeCount} onReset={reset}>
          <SearchInput
            value={filters.search}
            onChange={(search) => setFilters({ search })}
            placeholder="Search by title, description or symptom"
          />
          <FilterSelect
            label="Service"
            value={filters.serviceId}
            onChange={(serviceId) => setFilters({ serviceId })}
            options={serviceOptions}
          />
        </FilterBar>
        <QueryState query={runbooks} loading={<Skeleton rows={6} />}>
          {({ items, pagination }) =>
            items.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title={activeCount ? 'No runbooks match these filters' : 'No runbooks yet'}
                action={activeCount > 0 && <Button onClick={reset}>Reset filters</Button>}
              >
                {activeCount
                  ? 'Try a symptom, such as “timeout” or “sign-in”.'
                  : 'An administrator can write the first one.'}
              </EmptyState>
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {items.map((runbook) => (
                    <li key={runbook.id} className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <Link
                          to={`/runbooks/${runbook.id}`}
                          className="text-[15px] font-medium text-ink hover:text-accent"
                        >
                          {runbook.title}
                        </Link>
                        {runbook.isSample && <Badge>Sample</Badge>}
                      </div>
                      <p className="mt-1 max-w-prose">{runbook.description}</p>
                      <p className="mt-1 text-[13px] text-muted">
                        <Link to={`/services/${runbook.service.id}`} className="link">
                          {runbook.service.name}
                        </Link>{' '}
                        · Updated {formatDate(runbook.updatedAt)}
                      </p>
                    </li>
                  ))}
                </ul>
                <Pagination pagination={pagination} onPage={(page) => setFilters({ page })} noun="runbook" />
              </>
            )
          }
        </QueryState>
      </Panel>
    </>
  );
}
