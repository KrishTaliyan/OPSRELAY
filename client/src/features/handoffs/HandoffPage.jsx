import { useState } from 'react';
import { CircleCheckBig, ClipboardCheck, ClipboardCopy, Pencil, Send, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { HandoffStatusBadge } from '../../components/common/Badges.jsx';
import { Timeline } from '../../components/common/Timeline.jsx';
import { EmptyState, FormAlert, QueryState } from '../../components/feedback/States.jsx';
import { useToast } from '../../components/feedback/Toast.jsx';
import { TextAreaField } from '../../components/forms/Fields.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog, Dialog, DialogActions } from '../../components/ui/Dialog.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { formatDateTime, plural } from '../../utils/format.js';
import { humanizeMessage } from '../../utils/text.js';
import { ActionItems } from './ActionItems.jsx';
import { useCompleteHandoff, useDeleteHandoff, useHandoff, usePublishHandoff } from './api.js';
import { ContinuityPanel } from './Continuity.jsx';
import { HandoffLifecycle } from './HandoffLifecycle.jsx';
import { HandoffRoute } from './HandoffRoute.jsx';
import { ShiftBriefing } from './HandoffSections.jsx';
import { handoffToText } from './handoffText.js';
import { SnapshotCard } from './SnapshotCard.jsx';

export function HandoffPage() {
  const { id } = useParams();
  const handoff = useHandoff(id);
  return <QueryState query={handoff}>{(data) => <HandoffDetails handoff={data} />}</QueryState>;
}

function CompleteDialog({ handoff, onClose }) {
  const needsReason = handoff.permissions.completionNeedsReason;
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const complete = useCompleteHandoff(handoff.id, { onSuccess: onClose });

  const submit = (event) => {
    event.preventDefault();
    if (needsReason && reason.trim().length < 10) {
      setError({ message: 'Explain the reason in at least 10 characters.' });
      return;
    }
    complete.mutate({ reason: reason.trim() });
  };

  return (
    <Dialog
      title="Complete handoff"
      description={
        needsReason
          ? `${plural(handoff.openActionItemCount, 'action item')} still open. Closing anyway is recorded with your name and reason.`
          : 'Every action item is done. Completing the handoff makes it final.'
      }
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate>
        <TextAreaField
          label={needsReason ? 'Reason' : 'Closing note (optional)'}
          required={needsReason}
          rows={3}
          maxLength={1000}
          error={error}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError(null);
          }}
        />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={needsReason ? 'danger' : 'primary'} isLoading={complete.isPending}>
            Complete handoff
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function HandoffDetails({ handoff }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [dialog, setDialog] = useState(null);
  const closeDialog = () => setDialog(null);
  const publish = usePublishHandoff({ onSuccess: closeDialog, onError: closeDialog });
  const remove = useDeleteHandoff({ onSuccess: () => navigate('/handoffs', { replace: true }) });
  const { permissions, status, incidentSnapshots } = handoff;
  const isDraft = status === 'DRAFT';

  const copyAsText = async () => {
    try {
      await navigator.clipboard.writeText(handoffToText(handoff, window.location.href));
      toast.success('Copied. Paste it into a chat or email.');
    } catch {
      toast.error('Your browser did not allow copying.');
    }
  };

  return (
    <>
      <PageHeader
        title={handoff.title}
        crumbs={[{ label: 'Shift handoffs', to: '/handoffs' }]}
        meta={<HandoffStatusBadge value={status} />}
        actions={
          <>
            {!isDraft && (
              <Button icon={ClipboardCopy} onClick={copyAsText}>
                Copy as text
              </Button>
            )}
            {permissions.canEdit && (
              <>
                <Button variant="ghost" icon={Trash2} onClick={() => setDialog('delete')}>
                  Delete
                </Button>
                <Button icon={Pencil} to={`/handoffs/${handoff.id}/edit`}>
                  Edit
                </Button>
                <Button variant="primary" icon={Send} onClick={() => setDialog('publish')}>
                  Publish
                </Button>
              </>
            )}
            {permissions.canAcknowledge && (
              <Button variant="primary" icon={ClipboardCheck} to={`/handoffs/${handoff.id}/acknowledge`}>
                Review and acknowledge
              </Button>
            )}
            {permissions.canComplete && (
              <Button
                variant={permissions.completionNeedsReason ? 'secondary' : 'primary'}
                icon={CircleCheckBig}
                onClick={() => setDialog('complete')}
              >
                Complete handoff
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-4">
        {publish.isError && (
          <FormAlert>
            {publish.error.message} {publish.error.details.map((detail) => detail.message).join(' ')}
          </FormAlert>
        )}
        <HandoffRoute handoff={handoff} />
        <HandoffLifecycle handoff={handoff} />

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="space-y-4">
            <ShiftBriefing handoff={handoff} />
            <Panel
              title={`Incidents at handoff (${incidentSnapshots.length})`}
              description={
                isDraft
                  ? 'A preview. The final snapshot is captured when you publish.'
                  : `Frozen on ${formatDateTime(handoff.publishedAt)}. Later changes never alter this record.`
              }
              flush
            >
              {incidentSnapshots.length === 0 ? (
                <EmptyState title="No incidents selected">Edit the draft to add at least one.</EmptyState>
              ) : (
                incidentSnapshots.map((snapshot) => (
                  <SnapshotCard key={snapshot.incidentId} snapshot={snapshot} />
                ))
              )}
            </Panel>
          </div>

          <div className="space-y-4">
            {handoff.continuity && (
              <ContinuityPanel
                continuity={handoff.continuity}
                description={isDraft ? 'Questions the next engineer would have.' : 'As it was when published.'}
              />
            )}
            <ActionItems handoff={handoff} />
            {(handoff.acknowledgementNote || handoff.completionReason) && (
              <Panel title="Sign-off notes">
                <div className="space-y-3">
                  {handoff.acknowledgementNote && (
                    <p className="break-words">
                      <span className="block text-xs text-muted">{handoff.acknowledgedBy?.name}, on acknowledging</span>
                      <span className="text-ink">{handoff.acknowledgementNote}</span>
                    </p>
                  )}
                  {handoff.completionReason && (
                    <p className="break-words">
                      <span className="block text-xs text-muted">{handoff.completedBy?.name}, on completing</span>
                      <span className="text-ink">{handoff.completionReason}</span>
                    </p>
                  )}
                </div>
              </Panel>
            )}
            <Panel title="Activity">
              <Timeline
                events={handoff.events.map((event) => ({ ...event, message: humanizeMessage(event.description) }))}
              />
            </Panel>
          </div>
        </div>
      </div>

      {dialog === 'publish' && (
        <ConfirmDialog
          title="Publish this handoff?"
          variant="primary"
          confirmLabel="Publish"
          isPending={publish.isPending}
          onConfirm={() => publish.mutate(handoff.id)}
          onClose={closeDialog}
        >
          {handoff.incomingEngineer.name} will be asked to acknowledge it. The summary and incident snapshots
          cannot be changed afterwards.
          {handoff.continuity?.gaps.length > 0 && (
            <p className="mt-3 text-warn">
              The continuity check still shows {plural(handoff.continuity.gaps.length, 'open question')}.
            </p>
          )}
        </ConfirmDialog>
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete this draft?"
          confirmLabel="Delete draft"
          isPending={remove.isPending}
          onConfirm={() => remove.mutate(handoff.id)}
          onClose={closeDialog}
        >
          The draft and everything written in it will be removed. The incidents themselves are not affected.
        </ConfirmDialog>
      )}
      {dialog === 'complete' && <CompleteDialog handoff={handoff} onClose={closeDialog} />}
    </>
  );
}
