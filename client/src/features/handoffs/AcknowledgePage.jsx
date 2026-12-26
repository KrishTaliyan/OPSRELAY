import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { QueryState } from '../../components/feedback/States.jsx';
import { TextAreaField } from '../../components/forms/Fields.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { plural } from '../../utils/format.js';
import { useSession } from '../auth/api.js';
import { ActionItems } from './ActionItems.jsx';
import { useAcknowledgeHandoff, useHandoff } from './api.js';
import { ContinuityPanel } from './Continuity.jsx';
import { HandoffRoute } from './HandoffRoute.jsx';
import { ShiftBriefing } from './HandoffSections.jsx';
import { SnapshotCard } from './SnapshotCard.jsx';

export function AcknowledgePage() {
  const { id } = useParams();
  const handoff = useHandoff(id);
  return <QueryState query={handoff}>{(data) => <ReviewHandoff handoff={data} />}</QueryState>;
}

/**
 * The incoming engineer's view. Each incident is ticked off as it is read, so accepting
 * responsibility is a deliberate act rather than a reflex click.
 */
export function ReviewHandoff({ handoff }) {
  const navigate = useNavigate();
  const { data: user } = useSession();
  const [reviewed, setReviewed] = useState(() => new Set());
  const [note, setNote] = useState('');
  const [wantsTakeover, setWantsTakeover] = useState(true);
  const detailPath = `/handoffs/${handoff.id}`;
  const acknowledge = useAcknowledgeHandoff(handoff.id, {
    onSuccess: () => navigate(detailPath, { replace: true }),
  });

  if (!handoff.permissions.canAcknowledge) return <Navigate to={detailPath} replace />;

  const { incidentSnapshots, takeoverIncidents, continuity } = handoff;
  const isIncoming = handoff.incomingEngineer.id === user.id;
  const canTakeOver = takeoverIncidents.length > 0;
  const remaining = incidentSnapshots.length - reviewed.size;
  const toggle = (incidentId) =>
    setReviewed((current) => {
      const next = new Set(current);
      if (!next.delete(incidentId)) next.add(incidentId);
      return next;
    });

  return (
    <>
      <PageHeader
        title="Review and acknowledge"
        documentTitle="Acknowledge"
        crumbs={[
          { label: 'Shift handoffs', to: '/handoffs' },
          { label: handoff.title, to: detailPath },
        ]}
        description={handoff.title}
      />
      <div className="space-y-4">
        <HandoffRoute handoff={handoff} />
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="space-y-4">
            <ShiftBriefing handoff={handoff} />
            <Panel
              title={`Unresolved incidents (${incidentSnapshots.length})`}
              description="As they were when the handoff was published."
              flush
            >
              {incidentSnapshots.map((snapshot) => (
                <SnapshotCard
                  key={snapshot.incidentId}
                  snapshot={snapshot}
                  footer={
                    <label className="mt-3.5 flex w-fit cursor-pointer items-center gap-2.5 font-medium text-ink">
                      <input
                        type="checkbox"
                        className="size-4 accent-accent"
                        checked={reviewed.has(snapshot.incidentId)}
                        onChange={() => toggle(snapshot.incidentId)}
                      />
                      I have reviewed {snapshot.incidentNumber}
                    </label>
                  }
                />
              ))}
            </Panel>
          </div>

          <div className="space-y-4 xl:sticky xl:top-20">
            {continuity?.gaps.length > 0 && (
              <ContinuityPanel
                continuity={continuity}
                title="What this handoff leaves open"
                description={`Worth asking ${handoff.outgoingEngineer.name} before you accept.`}
              />
            )}
            <ActionItems handoff={handoff} />
            <Panel title="Accept responsibility">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  acknowledge.mutate({ note: note.trim(), takeOver: canTakeOver && wantsTakeover });
                }}
              >
                <p className="mb-4">
                  {isIncoming
                    ? 'By acknowledging, you confirm that you understand the open work and now own it.'
                    : `You are acknowledging on behalf of ${handoff.incomingEngineer.name}. Your name will be recorded.`}
                </p>
                {canTakeOver && (
                  <label className="mb-4 flex cursor-pointer items-start gap-2.5 rounded-md bg-raised p-3">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 shrink-0 accent-accent"
                      checked={wantsTakeover}
                      onChange={(event) => setWantsTakeover(event.target.checked)}
                    />
                    <span>
                      <span className="font-medium text-ink">
                        Assign {plural(takeoverIncidents.length, 'open incident')} to{' '}
                        {isIncoming ? 'me' : handoff.incomingEngineer.name}
                      </span>
                      <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
                        {takeoverIncidents.map((incident) => (
                          <span key={incident.id} className="whitespace-nowrap">
                            {incident.incidentNumber}
                          </span>
                        ))}
                      </span>
                    </span>
                  </label>
                )}
                <TextAreaField
                  label="Confirmation note (optional)"
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <Button
                  type="submit"
                  variant="primary"
                  icon={ClipboardCheck}
                  className="mt-4 w-full"
                  disabled={remaining > 0}
                  isLoading={acknowledge.isPending}
                >
                  Acknowledge handoff
                </Button>
                {remaining > 0 && (
                  <p className="mt-2 text-center text-[13px] text-muted">
                    Mark {remaining === 1 ? 'the remaining incident' : `the remaining ${remaining} incidents`} as
                    reviewed first.
                  </p>
                )}
              </form>
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}
