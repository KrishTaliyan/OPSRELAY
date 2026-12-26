import { ActionStatusBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState } from '../../components/feedback/States.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { ACTION_STATUS, toOptions } from '../../lib/options.js';
import { useUpdateActionItem } from './api.js';

function ActionStatusSelect({ handoffId, item }) {
  const update = useUpdateActionItem(handoffId);
  return (
    <select
      aria-label={`Status of “${item.description}”`}
      className="control w-auto py-1"
      // Shows the choice while it is being saved, and falls back to the stored value on failure.
      value={update.isPending ? update.variables.status : item.status}
      disabled={update.isPending}
      onChange={(event) => update.mutate({ itemId: item.id, status: event.target.value })}
    >
      {toOptions(ACTION_STATUS).map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

const HINTS = {
  DRAFT: 'Work starts once the handoff is acknowledged.',
  PUBLISHED: 'Work starts once the handoff is acknowledged.',
  ACKNOWLEDGED: 'Owners and the incoming engineer can update these.',
};

export function ActionItems({ handoff }) {
  const { actionItems, openActionItemCount, permissions, status } = handoff;
  const done = actionItems.length - openActionItemCount;
  return (
    <Panel
      title={actionItems.length ? `Action items (${done} of ${actionItems.length} done)` : 'Action items'}
      description={actionItems.length ? HINTS[status] : undefined}
      flush
    >
      {actionItems.length === 0 ? (
        <EmptyState title="No action items">Nothing specific was assigned in this handoff.</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {actionItems.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className={`break-words ${item.status === 'COMPLETED' ? 'text-muted line-through' : 'text-ink'}`}>
                  {item.description}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
                  <Person person={item.owner} />
                  {item.completedAt ? (
                    <span>
                      Done <RelativeTime value={item.completedAt} />
                    </span>
                  ) : (
                    item.dueAt && (
                      <span>
                        Due <RelativeTime value={item.dueAt} />
                      </span>
                    )
                  )}
                </div>
              </div>
              {permissions.updatableActionItemIds.includes(item.id) ? (
                <ActionStatusSelect handoffId={handoff.id} item={item} />
              ) : (
                <ActionStatusBadge value={item.status} />
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
