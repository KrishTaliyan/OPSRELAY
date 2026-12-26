import { FileText, Pencil } from 'lucide-react';
import { useParams } from 'react-router';
import { ActionStatusBadge, Badge, SeverityBadge } from '../../components/common/Badges.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState, QueriesState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { formatDate, formatDateTime, formatDuration } from '../../utils/format.js';
import { useIncident } from '../incidents/api.js';
import { usePostmortem } from './api.js';

const SECTIONS = [
  ['Summary', 'summary'],
  ['Impact', 'impact'],
  ['Root cause', 'rootCause'],
  ['Resolution', 'resolution'],
  ['Lessons learned', 'lessonsLearned'],
];

export function PostmortemPage() {
  const { id } = useParams();
  const incident = useIncident(id);
  const postmortem = usePostmortem(id);
  return (
    <QueriesState queries={[incident, postmortem]}>
      {(incidentData, data) =>
        data ? (
          <PostmortemDetails incident={incidentData} postmortem={data} />
        ) : (
          <NoPostmortem incident={incidentData} />
        )
      }
    </QueriesState>
  );
}

const crumbsFor = (incident) => [
  { label: 'Incidents', to: '/incidents' },
  { label: incident.incidentNumber, to: `/incidents/${incident.id}` },
];

const NoPostmortem = ({ incident }) => (
  <>
    <PageHeader title="Postmortem" crumbs={crumbsFor(incident)} />
    <Panel flush>
      <EmptyState
        icon={FileText}
        title="No postmortem yet"
        action={
          incident.permissions.canCreatePostmortem && (
            <Button variant="primary" to={`/incidents/${incident.id}/postmortem/edit`}>
              Write postmortem
            </Button>
          )
        }
      >
        {incident.status === 'RESOLVED'
          ? 'Record what happened while it is still fresh.'
          : 'It can be written once the incident is resolved.'}
      </EmptyState>
    </Panel>
  </>
);

function PostmortemDetails({ incident, postmortem }) {
  const timeToResolve = new Date(incident.resolvedAt) - new Date(incident.createdAt);
  return (
    <>
      <PageHeader
        title={incident.title}
        documentTitle="Postmortem"
        crumbs={crumbsFor(incident)}
        meta={
          <>
            <Badge tone={postmortem.status === 'COMPLETED' ? 'ok' : 'neutral'}>
              {postmortem.status === 'COMPLETED' ? 'Completed' : 'Draft'}
            </Badge>
            <SeverityBadge severity={incident.severity} />
            <span className="text-muted">
              Written by {postmortem.author.name} · Updated <RelativeTime value={postmortem.updatedAt} />
            </span>
          </>
        }
        actions={
          postmortem.permissions.canEdit && (
            <Button icon={Pencil} to={`/incidents/${incident.id}/postmortem/edit`}>
              Edit
            </Button>
          )
        }
      />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel title="What happened">
          <div className="space-y-6">
            {incident.resolvedAt && (
              <p className="text-muted">
                Reported {formatDateTime(incident.createdAt)}, resolved {formatDateTime(incident.resolvedAt)} (
                {formatDuration(timeToResolve)}).
              </p>
            )}
            {SECTIONS.map(([label, key]) => (
              <section key={key}>
                <h3 className="font-semibold">{label}</h3>
                <p className="mt-1 max-w-prose leading-relaxed break-words whitespace-pre-wrap">
                  {postmortem[key] || <span className="text-muted">Not written yet.</span>}
                </p>
              </section>
            ))}
          </div>
        </Panel>
        <Panel title="Follow-up actions" flush>
          {postmortem.actionItems.length === 0 ? (
            <EmptyState title="No follow-up actions" />
          ) : (
            <ul className="divide-y divide-line">
              {postmortem.actionItems.map((item) => (
                <li key={item.id} className="px-4 py-3">
                  <p className="text-ink">{item.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted">
                    <ActionStatusBadge value={item.status} />
                    <Person person={item.owner} />
                    {item.completedAt
                      ? `Done ${formatDate(item.completedAt)}`
                      : item.dueAt && `Due ${formatDate(item.dueAt)}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
