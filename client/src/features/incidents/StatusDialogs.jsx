import { useState } from 'react';
import { SelectField, TextAreaField } from '../../components/forms/Fields.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog, DialogActions } from '../../components/ui/Dialog.jsx';
import { INCIDENT_STATUS, toOptions } from '../../lib/options.js';
import { useChangeStatus } from './api.js';

const HINTS = {
  ACKNOWLEDGED: 'You are confirming that someone has seen this and will act on it.',
  INVESTIGATING: 'The cause is being looked into.',
  MONITORING: 'A fix is in place, and the team is watching whether it holds.',
  RESOLVED: 'This stops the SLA clock and makes the incident read-only.',
};

export function AdvanceStatusDialog({ incident, onClose }) {
  const status = incident.permissions.nextStatus;
  const label = INCIDENT_STATUS[status].toLowerCase();
  const [note, setNote] = useState('');
  const change = useChangeStatus(incident.id, {
    success: `${incident.incidentNumber} is now ${label}.`,
    onSuccess: onClose,
  });

  return (
    <Dialog title={`Move to ${label}`} description={HINTS[status]} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          change.mutate({ status, ...(note.trim() && { note: note.trim() }) });
        }}
      >
        <TextAreaField
          label="Note for the timeline (optional)"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={change.isPending}>
            Move to {label}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function CorrectStatusDialog({ incident, onClose }) {
  const options = toOptions(INCIDENT_STATUS).filter(({ value }) => value !== incident.status);
  const [status, setStatus] = useState(options[0].value);
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const change = useChangeStatus(incident.id, { success: 'Correction recorded.', onSuccess: onClose });

  const submit = (event) => {
    event.preventDefault();
    if (reason.trim().length < 10) {
      setError({ message: 'Explain the correction in at least 10 characters.' });
      return;
    }
    change.mutate({ status, correction: true, reason: reason.trim() });
  };

  return (
    <Dialog
      title="Correct status"
      description="This skips the normal lifecycle. Your name and reason are added to the audit trail."
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <SelectField
          label="Correct status"
          options={options}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        />
        <TextAreaField
          label="Reason"
          required
          rows={3}
          maxLength={500}
          error={error}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError(null);
          }}
        />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" isLoading={change.isPending}>
            Record correction
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
