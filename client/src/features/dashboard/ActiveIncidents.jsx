import { ShieldCheck, Siren } from 'lucide-react';
import { Link } from 'react-router';
import { DataTable } from '../../components/common/DataTable.jsx';
import { incidentColumns } from '../../components/common/incidentColumns.jsx';
import { EmptyState } from '../../components/feedback/States.jsx';
import { Panel } from '../../components/ui/Panel.jsx';

const { titleWithService, severity, status, sla, assigneeWithUpdate } = incidentColumns;
const COLUMNS = [titleWithService, severity, status, sla, assigneeWithUpdate];

export const ActiveIncidents = ({ incidents }) => (
  <Panel
    icon={Siren}
    title="Active incidents"
    description="Most severe first, then nearest deadline."
    flush
    actions={
      <Link to="/incidents?status=ACTIVE" className="link">
        View all
      </Link>
    }
  >
    {incidents.length === 0 ? (
      <EmptyState icon={ShieldCheck} title="No active incidents">
        Everything reported so far has been resolved.
      </EmptyState>
    ) : (
      <DataTable
        caption="Active incidents"
        columns={COLUMNS}
        rows={incidents}
        getHref={(row) => `/incidents/${row.id}`}
      />
    )}
  </Panel>
);
