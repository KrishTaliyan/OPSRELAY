import { Timeline } from '../../components/common/Timeline.jsx';
import { QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { humanizeMessage } from '../../utils/text.js';
import { useIncidentActivities } from './api.js';

export function IncidentTimeline({ incidentId }) {
  const activities = useIncidentActivities(incidentId);
  return (
    <Panel title="Audit trail" description="Recorded automatically. Entries cannot be edited or removed.">
      <QueryState query={activities} loading={<Skeleton rows={4} />}>
        {({ items, pagination }) => (
          <>
            <Timeline events={items.map((item) => ({ ...item, message: humanizeMessage(item.message) }))} />
            {pagination.total > items.length && (
              <p className="mt-4 text-muted">
                Showing the latest {items.length} of {pagination.total} entries.
              </p>
            )}
          </>
        )}
      </QueryState>
    </Panel>
  );
}
