import { HandoffStatusBadge } from '../../components/common/Badges.jsx';
import { DataTable } from '../../components/common/DataTable.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { formatDateTime } from '../../utils/format.js';

const COLUMNS = [
  { key: 'title', header: 'Title', primary: true, cell: (row) => row.title, className: 'min-w-44' },
  { key: 'status', header: 'Status', cell: (row) => <HandoffStatusBadge value={row.status} /> },
  { key: 'outgoing', header: 'Outgoing', cell: (row) => <Person person={row.outgoingEngineer} /> },
  { key: 'incoming', header: 'Incoming', cell: (row) => <Person person={row.incomingEngineer} /> },
  { key: 'incidents', header: 'Incidents', cell: (row) => <span className="tabular-nums">{row.incidentCount}</span> },
  {
    key: 'actions',
    header: 'Open tasks',
    cell: (row) => (
      <span className="tabular-nums">
        {row.openActionItemCount} of {row.actionItemCount}
      </span>
    ),
  },
  {
    key: 'shift',
    header: 'Shift',
    cell: (row) => (
      <span className="text-[13px]">
        <span className="whitespace-nowrap">{formatDateTime(row.shiftStartAt)}</span> –{' '}
        <span className="whitespace-nowrap">{formatDateTime(row.shiftEndAt)}</span>
      </span>
    ),
  },
  { key: 'published', header: 'Published', cell: (row) => <RelativeTime value={row.publishedAt} /> },
  { key: 'acknowledged', header: 'Acknowledged', cell: (row) => <RelativeTime value={row.acknowledgedAt} /> },
];

export const HandoffTable = ({ caption, rows }) => (
  <DataTable caption={caption} columns={COLUMNS} rows={rows} getHref={(row) => `/handoffs/${row.id}`} />
);
