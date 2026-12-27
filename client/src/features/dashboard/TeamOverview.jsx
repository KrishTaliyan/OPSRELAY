import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { QueryState } from '../../components/feedback/States.jsx';
import { ActiveIncidents } from './ActiveIncidents.jsx';
import { ActivityPanel } from './ActivityPanel.jsx';
import { SeverityChart, StatusChart, TrendChart } from './Charts.jsx';
import { HandoffAttention } from './HandoffAttention.jsx';
import { TeamKpis } from './Kpis.jsx';
import { MyActions, ServiceHealthPanel, WorkloadPanel } from './SidePanels.jsx';

/** An administrator's home page: everything the team is doing. */
export const TeamOverview = ({ overview, days, onDaysChange }) => (
  <>
    <PageHeader title="Overview" description="What needs attention, and who has it." />
    <QueryState query={overview}>
      {(data) => (
        <div className="stagger space-y-5">
          <TeamKpis kpis={data.kpis} />

          <div className="grid items-start gap-5 min-[1560px]:grid-cols-[minmax(0,1fr)_20rem]">
            <ActiveIncidents incidents={data.activeIncidents} />
            <HandoffAttention handoffs={data.handoffs} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <TrendChart data={data.charts.trend} days={days} onDaysChange={onDaysChange} />
            <SeverityChart data={data.charts.bySeverity} />
            <StatusChart data={data.charts.byStatus} />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="space-y-5">
              <ServiceHealthPanel services={data.services} />
              <WorkloadPanel engineers={data.workload} />
            </div>
            <div className="space-y-5">
              <MyActions items={data.myActionItems} />
              <ActivityPanel />
            </div>
          </div>
        </div>
      )}
    </QueryState>
  </>
);
