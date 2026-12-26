import { useState } from 'react';
import { CircleCheck, ClipboardCheck } from 'lucide-react';
import { Pagination } from '../../components/common/DataTable.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { formatDateTime, plural } from '../../utils/format.js';
import { useHandoffs } from './api.js';
import { HandoffTable } from './HandoffTable.jsx';

const WaitingItem = ({ handoff }) => (
  <li className="flex flex-wrap items-center justify-between gap-4 p-4">
    <div className="min-w-0 flex-1 basis-72">
      <h3 className="text-[15px] font-semibold">{handoff.title}</h3>
      <p className="mt-1 text-muted">
        From <span className="text-ink">{handoff.outgoingEngineer.name}</span> ·{' '}
        {plural(handoff.incidentCount, 'unresolved incident')} · {plural(handoff.openActionItemCount, 'open action')}
      </p>
      <p className="mt-0.5 text-[13px] text-muted">
        Shift {formatDateTime(handoff.shiftStartAt)} – {formatDateTime(handoff.shiftEndAt)} · Published{' '}
        <RelativeTime value={handoff.publishedAt} />
      </p>
    </div>
    <Button variant="primary" icon={ClipboardCheck} to={`/handoffs/${handoff.id}/acknowledge`}>
      Review and acknowledge
    </Button>
  </li>
);

export function IncomingHandoffsPage() {
  const [page, setPage] = useState(1);
  const waiting = useHandoffs({ box: 'incoming', status: 'PUBLISHED', limit: 50 });
  const all = useHandoffs({ box: 'incoming', page });

  return (
    <>
      <PageHeader
        title="Incoming handoffs"
        crumbs={[{ label: 'Shift handoffs', to: '/handoffs' }]}
        description="Handoffs addressed to you."
      />
      <div className="space-y-4">
        <Panel title="Waiting for your acknowledgement" flush>
          <QueryState query={waiting} loading={<Skeleton rows={3} />}>
            {({ items }) =>
              items.length === 0 ? (
                <EmptyState icon={CircleCheck} title="Nothing is waiting for you">
                  When someone hands a shift to you, it appears here for review.
                </EmptyState>
              ) : (
                <ul className="divide-y divide-line">
                  {items.map((handoff) => (
                    <WaitingItem key={handoff.id} handoff={handoff} />
                  ))}
                </ul>
              )
            }
          </QueryState>
        </Panel>
        <Panel title="Everything handed to you" flush>
          <QueryState query={all} loading={<Skeleton rows={4} />}>
            {({ items, pagination }) =>
              items.length === 0 ? (
                <EmptyState title="No history yet">Handoffs you receive are kept here.</EmptyState>
              ) : (
                <>
                  <HandoffTable caption="Everything handed to you" rows={items} />
                  <Pagination pagination={pagination} onPage={setPage} noun="handoff" />
                </>
              )
            }
          </QueryState>
        </Panel>
      </div>
    </>
  );
}
