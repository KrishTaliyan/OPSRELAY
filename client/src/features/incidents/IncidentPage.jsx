import { useState } from 'react';
import { FileText, Pencil, UserCheck } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { IncidentStatusBadge, SeverityBadge } from '../../components/common/Badges.jsx';
import { SlaPanel } from '../../components/common/Sla.jsx';
import { RelativeTime } from '../../components/common/Time.jsx';
import { QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Person } from '../../components/ui/Avatar.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Facts, Panel } from '../../components/ui/Panel.jsx';
import { ENVIRONMENT, INCIDENT_STATUS } from '../../lib/options.js';
import { formatDateTime } from '../../utils/format.js';
import { useSession } from '../auth/api.js';
import { useIncident, useUpdateIncident } from './api.js';
import { IncidentDiscussion } from './IncidentDiscussion.jsx';
import { RelatedHandoffs, RelatedPostmortem, RelatedRunbooks } from './IncidentRelated.jsx';
import { IncidentTimeline } from './IncidentTimeline.jsx';
import { AdvanceStatusDialog, CorrectStatusDialog } from './StatusDialogs.jsx';
import { Lifecycle } from './Lifecycle.jsx';
import { SimilarIncidents } from './SimilarIncidents.jsx';

export function IncidentPage() {
  const { id } = useParams();
  const incident = useIncident(id);
  return <QueryState query={incident}>{(data) => <IncidentDetails incident={data} />}</QueryState>;
}

function IncidentDetails({ incident }) {
  const [dialog, setDialog] = useState(null);
  const { data: user } = useSession();
  const claim = useUpdateIncident(incident.id, { success: 'This incident is now assigned to you.' });
  const { permissions } = incident;
  const closeDialog = () => setDialog(null);

  return (
    <>
      <PageHeader
        title={incident.title}
        documentTitle={incident.incidentNumber}
        crumbs={[{ label: 'Incidents', to: '/incidents' }]}
        meta={
          <>
            <span className="font-mono text-muted">{incident.incidentNumber}</span>
            <SeverityBadge severity={incident.severity} />
            <IncidentStatusBadge value={incident.status} />
            <span className="text-muted">
              Updated <RelativeTime value={incident.updatedAt} />
            </span>
          </>
        }
        actions={
          <>
            {permissions.canClaim && (
              <Button
                icon={UserCheck}
                isLoading={claim.isPending}
                onClick={() => claim.mutate({ assigneeId: user.id })}
              >
                Assign to me
              </Button>
            )}
            {permissions.canEdit && (
              <Button icon={Pencil} to={`/incidents/${incident.id}/edit`}>
                Edit
              </Button>
            )}
            {permissions.canCreatePostmortem && (
              <Button variant="primary" icon={FileText} to={`/incidents/${incident.id}/postmortem/edit`}>
                Write postmortem
              </Button>
            )}
            {permissions.nextStatus && (
              <Button variant="primary" onClick={() => setDialog('advance')}>
                Move to {INCIDENT_STATUS[permissions.nextStatus].toLowerCase()}
              </Button>
            )}
          </>
        }
      />

      <Lifecycle
        status={incident.status}
        onCorrect={permissions.canCorrectStatus ? () => setDialog('correct') : undefined}
      />

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <Panel title="Details">
            <p className="max-w-prose leading-relaxed whitespace-pre-wrap text-ink">{incident.description}</p>
            <h3 className="mt-5 text-xs font-normal text-muted">Impact</h3>
            <p className="mt-0.5 max-w-prose leading-relaxed whitespace-pre-wrap">
              {incident.impactDescription || <span className="text-muted">Not described yet.</span>}
            </p>
            {incident.tags.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tags">
                {incident.tags.map((tag) => (
                  <li key={tag} className="rounded bg-raised px-2 py-0.5 text-xs">
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <SimilarIncidents incidentId={incident.id} />
          <IncidentDiscussion incidentId={incident.id} canComment={permissions.canComment} />
          <IncidentTimeline incidentId={incident.id} />
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
          <Panel title="SLA">
            <SlaPanel sla={incident.sla} resolvedAt={incident.resolvedAt} />
          </Panel>
          <Panel title="Ownership">
            <Facts
              className="grid-cols-2"
              items={[
                ['Assignee', <Person key="assignee" person={incident.assignee} />],
                ['Reporter', <Person key="reporter" person={incident.reporter} />],
                [
                  'Affected service',
                  <Link key="service" to={`/services/${incident.service.id}`} className="link">
                    {incident.service.name}
                  </Link>,
                ],
                ['Environment', ENVIRONMENT[incident.environment]],
                ['Reported', formatDateTime(incident.createdAt)],
                ['Acknowledged', formatDateTime(incident.acknowledgedAt)],
              ]}
            />
          </Panel>
          <RelatedHandoffs handoffs={incident.relatedHandoffs} />
          <RelatedRunbooks runbooks={incident.relatedRunbooks} />
          <RelatedPostmortem incident={incident} />
        </div>
      </div>

      {dialog === 'advance' && <AdvanceStatusDialog incident={incident} onClose={closeDialog} />}
      {dialog === 'correct' && <CorrectStatusDialog incident={incident} onClose={closeDialog} />}
    </>
  );
}
