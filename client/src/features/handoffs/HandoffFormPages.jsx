import { Navigate, useParams } from 'react-router';
import { QueryState } from '../../components/feedback/States.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { useHandoff } from './api.js';
import { HandoffForm } from './HandoffForm.jsx';

const HANDOFFS_CRUMB = { label: 'Shift handoffs', to: '/handoffs' };

export const CreateHandoffPage = () => (
  <>
    <PageHeader
      title="Prepare handoff"
      crumbs={[HANDOFFS_CRUMB]}
      description="Write what the next engineer needs to know. Nothing is shared until you publish."
    />
    <HandoffForm />
  </>
);

export function EditHandoffPage() {
  const { id } = useParams();
  const handoff = useHandoff(id);
  return (
    <QueryState query={handoff}>
      {(data) =>
        data.permissions.canEdit ? (
          <>
            <PageHeader
              title="Edit draft"
              crumbs={[HANDOFFS_CRUMB, { label: data.title, to: `/handoffs/${id}` }]}
              description="Only you and administrators can see this draft."
            />
            <HandoffForm handoff={data} />
          </>
        ) : (
          <Navigate to={`/handoffs/${id}`} replace />
        )
      }
    </QueryState>
  );
}
