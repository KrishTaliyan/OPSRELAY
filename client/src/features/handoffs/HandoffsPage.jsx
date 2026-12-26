import { useMemo } from 'react';
import { Inbox, Plus, SearchX } from 'lucide-react';
import { Pagination } from '../../components/common/DataTable.jsx';
import { FilterBar, FilterSelect, SearchInput } from '../../components/common/Filters.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { HANDOFF_STATUS, toOptions, toPersonOptions } from '../../lib/options.js';
import { useCan } from '../auth/useCan.js';
import { useOperators } from '../team/api.js';
import { useHandoffs, useIncomingCount } from './api.js';
import { HandoffTable } from './HandoffTable.jsx';

const DEFAULTS = { search: '', status: '', engineerId: '', from: '', to: '', page: '1' };

/** Turns picked calendar days into the start and end of those days in local time. */
const toApiFilters = ({ from, to, ...filters }) => ({
  ...filters,
  from: from && new Date(`${from}T00:00:00`).toISOString(),
  to: to && new Date(`${to}T23:59:59`).toISOString(),
});

const DateFilter = ({ label, value, onChange }) => (
  <label className="flex items-center gap-2 text-[13px] text-muted">
    {label}
    <input
      type="date"
      className="control w-auto"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
);

export function HandoffsPage() {
  const can = useCan();
  const { filters, setFilters, reset, activeCount } = useUrlFilters(DEFAULTS);
  const apiFilters = useMemo(() => toApiFilters(filters), [filters]);
  const handoffs = useHandoffs(apiFilters);
  const { data: incomingCount } = useIncomingCount();
  const { data: operators } = useOperators();
  const set = (key) => (value) => setFilters({ [key]: value });

  const createButton = can.operate && (
    <Button variant="primary" icon={Plus} to="/handoffs/new">
      Prepare handoff
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Shift handoffs"
        description="Who handed what to whom, and whether it was accepted."
        actions={
          <>
            {can.operate && (
              <Button icon={Inbox} to="/handoffs/incoming">
                Incoming{incomingCount > 0 && ` (${incomingCount})`}
              </Button>
            )}
            {createButton}
          </>
        }
      />
      <Panel flush>
        <FilterBar activeCount={activeCount} onReset={reset}>
          <SearchInput
            value={filters.search}
            onChange={set('search')}
            placeholder="Search by title, summary or incident ID"
          />
          <FilterSelect
            label="Status"
            value={filters.status}
            onChange={set('status')}
            options={toOptions(HANDOFF_STATUS)}
          />
          <FilterSelect
            label="Engineer"
            value={filters.engineerId}
            onChange={set('engineerId')}
            options={toPersonOptions(operators)}
          />
          <DateFilter label="From" value={filters.from} onChange={set('from')} />
          <DateFilter label="To" value={filters.to} onChange={set('to')} />
        </FilterBar>

        <QueryState query={handoffs} loading={<Skeleton rows={5} />}>
          {({ items, pagination }) =>
            items.length === 0 ? (
              <EmptyState
                icon={activeCount ? SearchX : undefined}
                title={activeCount ? 'No handoffs match these filters' : 'No handoffs yet'}
                action={activeCount ? <Button onClick={reset}>Reset filters</Button> : createButton}
              >
                {activeCount
                  ? 'Remove a filter or search for something else.'
                  : 'Prepare one before your shift ends, so the next engineer starts with full context.'}
              </EmptyState>
            ) : (
              <>
                <HandoffTable caption="Shift handoffs" rows={items} />
                <Pagination pagination={pagination} onPage={(page) => setFilters({ page })} noun="handoff" />
              </>
            )
          }
        </QueryState>
      </Panel>
    </>
  );
}
