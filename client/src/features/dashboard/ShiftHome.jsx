import { Plus } from 'lucide-react';
import { QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ActiveIncidents } from './ActiveIncidents.jsx';
import { ActivityPanel } from './ActivityPanel.jsx';
import { HandoffAttention } from './HandoffAttention.jsx';
import { ShiftKpis } from './Kpis.jsx';
import { MyIncidents } from './MyIncidents.jsx';
import { MyActions, WorkloadPanel } from './SidePanels.jsx';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5 || hour >= 18) return 'Good evening';
  return hour < 12 ? 'Good morning' : 'Good afternoon';
}

/** An engineer's home page: their own work first, then the rest of the team. */
export const ShiftHome = ({ user, overview }) => (
  <>
    <PageHeader
      title={`${greeting()}, ${user.name.split(' ')[0]}`}
      documentTitle="My shift"
      description="Your work first, then everything else that is open."
      actions={
        <Button icon={Plus} to="/handoffs/new">
          Prepare handoff
        </Button>
      }
    />
    <QueryState query={overview}>
      {(data) => (
        <div className="stagger space-y-5">
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <MyIncidents user={user} />
            <HandoffAttention handoffs={data.handoffs} />
          </div>
          <ShiftKpis kpis={data.kpis} />
          <ActiveIncidents incidents={data.activeIncidents} />
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="space-y-5">
              <MyActions items={data.myActionItems} />
              <WorkloadPanel engineers={data.workload} />
            </div>
            <ActivityPanel />
          </div>
        </div>
      )}
    </QueryState>
  </>
);
