import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { DataTable } from '../../components/common/DataTable.jsx';
import { incidentColumns } from '../../components/common/incidentColumns.jsx';
import { EmptyState, QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { plural } from '../../utils/format.js';
import { ActivityPanel } from './ActivityPanel.jsx';
import { useOverview } from './api.js';
import { SeverityChart, StatusChart, TrendChart } from './Charts.jsx';
import { HandoffAttention } from './HandoffAttention.jsx';
import { MyActions, ServiceHealthPanel, WorkloadPanel } from './SidePanels.jsx';

const { titleWithService, severity, status, sla, assigneeWithUpdate } = incidentColumns;
const ACTIVE_COLUMNS = [titleWithService, severity, status, sla, assigneeWithUpdate];

const Kpi = ({ label, value, detail, to, alert }) => (
  <Link
    to={to}
    className="group flex flex-col bg-surface px-4 py-3.5 transition-colors hover:bg-raised focus-visible:z-10"
  >
    <span className="text-[13px] text-muted group-hover:text-soft">{label}</span>
    <span className={`mt-1 text-[28px] leading-none font-semibold ${alert && value > 0 ? 'text-crit' : 'text-ink'}`}>
      {value}
    </span>
    <span className="mt-1.5 text-xs text-muted">{detail}</span>
  </Link>
);

function KpiStrip({ kpis }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
      <Kpi
        label="Active incidents"
        value={kpis.activeIncidents}
        detail={`${kpis.unassignedIncidents} without an owner`}
        to="/incidents?status=ACTIVE"
      />
      <Kpi
        label="Critical incidents"
        value={kpis.criticalIncidents}
        detail="Active now"
        to="/incidents?status=ACTIVE&severity=CRITICAL"
        alert
      />
      <Kpi
        label="SLA breaches"
        value={kpis.slaBreaches}
        detail="Active and past deadline"
        to="/incidents?status=ACTIVE&sla=BREACHED"
        alert
      />
      <Kpi
        label="Resolved incidents"
        value={kpis.resolvedIncidents}
        detail="All time"
        to="/incidents?status=RESOLVED"
      />
      <Kpi
        label="Pending handoffs"
        value={kpis.pendingHandoffs}
        detail={`${plural(kpis.openActionItems, 'open action')} in total`}
        to="/handoffs?status=PUBLISHED"
      />
      <Kpi
        label="Waiting for you"
        value={kpis.incomingUnacknowledged}
        detail="Handoffs to acknowledge"
        to="/handoffs/incoming"
      />
    </div>
  );
}

export function DashboardPage() {
  const [days, setDays] = useState(7);
  const overview = useOverview(days);

  return (
    <>
      <PageHeader title="Overview" description="What needs attention, and who has it." />
      <QueryState query={overview}>
        {(data) => (
          <div className="space-y-4">
            <KpiStrip kpis={data.kpis} />

            <div className="grid items-start gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_20rem]">
              <Panel
                title="Active incidents"
                description="Most severe first, then nearest deadline."
                flush
                actions={
                  <Link to="/incidents?status=ACTIVE" className="link">
                    View all
                  </Link>
                }
              >
                {data.activeIncidents.length === 0 ? (
                  <EmptyState icon={ShieldCheck} title="No active incidents">
                    Everything reported so far has been resolved.
                  </EmptyState>
                ) : (
                  <DataTable
                    caption="Active incidents"
                    columns={ACTIVE_COLUMNS}
                    rows={data.activeIncidents}
                    getHref={(row) => `/incidents/${row.id}`}
                  />
                )}
              </Panel>
              <HandoffAttention handoffs={data.handoffs} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <TrendChart data={data.charts.trend} days={days} onDaysChange={setDays} />
              <SeverityChart data={data.charts.bySeverity} />
              <StatusChart data={data.charts.byStatus} />
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-2">
              <div className="space-y-4">
                <ServiceHealthPanel services={data.services} />
                <WorkloadPanel engineers={data.workload} />
              </div>
              <div className="space-y-4">
                <MyActions items={data.myActionItems} />
                <ActivityPanel />
              </div>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}
