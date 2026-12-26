import { ENVIRONMENT } from '../../lib/options.js';
import { Person } from '../ui/Avatar.jsx';
import { IncidentStatusBadge, SeverityBadge } from './Badges.jsx';
import { SlaBadge } from './Sla.jsx';
import { RelativeTime } from './Time.jsx';

/** Column definitions shared by every incident table, so they all look and sort the same. */
const title = (detail) => ({
  key: 'title',
  header: 'Incident',
  primary: true,
  className: 'min-w-48',
  cell: (row) => (
    <>
      {row.title}
      <span className="mt-0.5 block text-[13px] font-normal text-muted">
        <span className="font-mono">{row.incidentNumber}</span>
        {detail?.(row)}
      </span>
    </>
  ),
});

export const incidentColumns = {
  title: title(),
  titleWithService: title((row) => ` · ${row.service.name}`),
  severity: {
    key: 'severity',
    header: 'Severity',
    sortKey: 'severity',
    cell: (row) => <SeverityBadge severity={row.severity} />,
  },
  status: {
    key: 'status',
    header: 'Status',
    sortKey: 'status',
    cell: (row) => <IncidentStatusBadge value={row.status} />,
  },
  sla: { key: 'sla', header: 'SLA', sortKey: 'slaDeadlineAt', cell: (row) => <SlaBadge sla={row.sla} /> },
  service: {
    key: 'service',
    header: 'Service',
    cell: (row) => (
      <>
        {row.service.name}
        <span className="block text-[13px] text-muted">{ENVIRONMENT[row.environment]}</span>
      </>
    ),
  },
  assignee: { key: 'assignee', header: 'Assignee', cell: (row) => <Person person={row.assignee} /> },
  /** For narrow tables: when it last moved sits under who has it. */
  assigneeWithUpdate: {
    key: 'assignee',
    header: 'Assignee',
    cell: (row) => (
      <>
        <Person person={row.assignee} />
        <span className="mt-0.5 block text-[13px] whitespace-nowrap text-muted">
          Updated <RelativeTime value={row.updatedAt} />
        </span>
      </>
    ),
  },
  created: {
    key: 'created',
    header: 'Created',
    sortKey: 'createdAt',
    cell: (row) => <RelativeTime value={row.createdAt} />,
  },
  updated: {
    key: 'updated',
    header: 'Updated',
    sortKey: 'updatedAt',
    cell: (row) => <RelativeTime value={row.updatedAt} />,
  },
  resolved: { key: 'resolved', header: 'Resolved', cell: (row) => <RelativeTime value={row.resolvedAt} /> },
};
