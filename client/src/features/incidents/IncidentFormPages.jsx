import { Navigate, useNavigate, useParams } from 'react-router';
import { QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { useCreateIncident, useIncident, useUpdateIncident } from './api.js';
import { IncidentForm } from './IncidentForm.jsx';

const INCIDENTS_CRUMB = { label: 'Incidents', to: '/incidents' };

export function CreateIncidentPage() {
  const navigate = useNavigate();
  const create = useCreateIncident({ onSuccess: (incident) => navigate(`/incidents/${incident.id}`) });

  return (
    <>
      <PageHeader
        title="Report incident"
        crumbs={[INCIDENTS_CRUMB]}
        description="You will be recorded as the reporter. The SLA clock starts when you submit."
      />
      <IncidentForm
        submitLabel="Report incident"
        cancelTo="/incidents"
        isPending={create.isPending}
        onSubmit={(body, onError) => create.mutate(body, { onError })}
      />
    </>
  );
}

export function EditIncidentPage() {
  const { id } = useParams();
  const incident = useIncident(id);
  return <QueryState query={incident}>{(data) => <EditIncident incident={data} />}</QueryState>;
}

function EditIncident({ incident }) {
  const navigate = useNavigate();
  const detailPath = `/incidents/${incident.id}`;
  const update = useUpdateIncident(incident.id, { onSuccess: () => navigate(detailPath) });

  // Reached through an old link after the incident was resolved.
  if (!incident.permissions.canEdit) return <Navigate to={detailPath} replace />;
  return (
    <>
      <PageHeader
        title={`Edit ${incident.incidentNumber}`}
        crumbs={[INCIDENTS_CRUMB, { label: incident.incidentNumber, to: detailPath }]}
        documentTitle="Edit"
      />
      <IncidentForm
        incident={incident}
        submitLabel="Save changes"
        cancelTo={detailPath}
        isPending={update.isPending}
        onSubmit={(body, onError) => update.mutate(body, { onError })}
      />
    </>
  );
}
