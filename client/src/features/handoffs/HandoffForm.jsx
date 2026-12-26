import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ListPlus, Plus, Send, Trash2, X } from 'lucide-react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { FormAlert, QueriesState } from '../../components/feedback/States.jsx';
import { SelectField, TextAreaField, TextField } from '../../components/forms/Fields.jsx';
import { Button, IconButton } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { useToast } from '../../components/feedback/Toast.jsx';
import { toPersonOptions } from '../../lib/options.js';
import { plural } from '../../utils/format.js';
import { applyServerErrors } from '../../utils/forms.js';
import { useSession } from '../auth/api.js';
import { useCan } from '../auth/useCan.js';
import { useOperators } from '../team/api.js';
import { useContinuityCheck, usePublishHandoff, useSaveHandoff, useSuggestedIncidents } from './api.js';
import { ContinuityPanel } from './Continuity.jsx';
import { emptyHandoff, handoffSchema, toFormValues, toRequestBody } from './handoffFormModel.js';
import { IncidentPicker } from './IncidentPicker.jsx';

/** Creates a handoff, or edits an existing draft when `handoff` is given. */
export function HandoffForm({ handoff }) {
  const operators = useOperators();
  return (
    <QueriesState queries={[operators]}>
      {(people) => <Fields handoff={handoff} people={people} />}
    </QueriesState>
  );
}

function SelectedIncident({ field, index, register, errors, onRemove }) {
  const path = `incidents.${index}`;
  return (
    <li className="rounded-md border border-line bg-canvas/40 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-medium">
          <span className="mr-2 font-mono text-[13px] font-normal text-muted">{field.incidentNumber}</span>
          {field.title}
        </h3>
        <IconButton icon={X} label={`Remove ${field.incidentNumber}`} onClick={onRemove} className="-mt-1 -mr-1" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <TextAreaField
          label="Investigation so far"
          className="md:col-span-2"
          rows={3}
          placeholder="What you found, and what did not work"
          hint="If left empty, the latest investigation note is used."
          error={errors?.investigationContext}
          {...register(`${path}.investigationContext`)}
        />
        <TextAreaField label="Blocker" rows={2} error={errors?.blocker} {...register(`${path}.blocker`)} />
        <TextAreaField
          label="Recommended next action"
          rows={2}
          error={errors?.nextAction}
          {...register(`${path}.nextAction`)}
        />
      </div>
    </li>
  );
}

/** Offers the outgoing engineer's own open incidents, which are what a handoff is mostly about. */
function SuggestedIncidents({ incidents, isOwnShift, onAdd }) {
  if (incidents.length === 0) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-accent/40 bg-accent/8 px-3.5 py-3">
      <p className="min-w-0 flex-1 basis-72">
        <span className="font-medium text-ink">
          {plural(incidents.length, 'open incident')} assigned to {isOwnShift ? 'you' : 'the outgoing engineer'}
        </span>{' '}
        {incidents.length === 1 ? 'is' : 'are'} not in this handoff yet:{' '}
        {incidents.map((incident) => incident.title).join(', ')}.
      </p>
      <Button size="sm" icon={ListPlus} onClick={() => onAdd(incidents)}>
        {incidents.length === 1 ? 'Add it' : 'Add them all'}
      </Button>
    </div>
  );
}

/**
 * Checks the handoff as it is written. Watching every field re-renders on each keystroke, so this
 * is a component of its own: typing redraws this panel and not the whole form.
 */
function LiveContinuity({ control, missing, onAdd }) {
  const written = useWatch({ control });
  const continuity = useContinuityCheck({
    outgoingEngineerId: written.outgoingEngineerId,
    hasSummary: Boolean(written.summary?.trim()),
    incidents: (written.incidents ?? []).map((item) => ({
      incidentId: item.incidentId,
      hasContext: Boolean(item.investigationContext?.trim()),
      hasNextAction: Boolean(item.nextAction?.trim()),
    })),
  });
  if (!continuity.data) return null;

  const addLeftBehind = (gap) => {
    const incident = missing.find((candidate) => candidate.id === gap.incidentId);
    if (gap.code !== 'LEFT_BEHIND' || !incident) return null;
    return (
      <Button size="sm" onClick={() => onAdd([incident])}>
        Add
      </Button>
    );
  };
  return (
    <ContinuityPanel
      continuity={continuity.data}
      description="Questions the next engineer would have. You can still publish with gaps, and they will be shown."
      renderAction={addLeftBehind}
    />
  );
}

function Fields({ handoff, people }) {
  const navigate = useNavigate();
  const toast = useToast();
  const can = useCan();
  const { data: user } = useSession();
  const [formErrors, setFormErrors] = useState([]);
  const options = toPersonOptions(people);

  const { register, control, handleSubmit, setError, clearErrors, formState } = useForm({
    resolver: zodResolver(handoffSchema),
    defaultValues: handoff ? toFormValues(handoff) : emptyHandoff(user),
  });
  const { errors } = formState;
  const incidents = useFieldArray({ control, name: 'incidents' });
  const actionItems = useFieldArray({ control, name: 'actionItems' });
  const selectedIds = new Set(incidents.fields.map((field) => field.incidentId));

  const outgoingEngineerId = useWatch({ control, name: 'outgoingEngineerId' });
  const suggestions = useSuggestedIncidents(outgoingEngineerId);
  const missing = (suggestions.data?.items ?? []).filter((incident) => !selectedIds.has(incident.id));

  const save = useSaveHandoff(handoff?.id, { silentError: true });
  const publish = usePublishHandoff({ silentError: true });
  const isPending = save.isPending || publish.isPending;

  const addIncidents = (added) => {
    clearErrors('incidents');
    incidents.append(
      added.map((incident) => ({
        incidentId: incident.id,
        incidentNumber: incident.incidentNumber,
        title: incident.title,
        investigationContext: '',
        blocker: '',
        nextAction: '',
      })),
      { shouldFocus: false },
    );
  };
  const toggleIncident = (incident) => {
    const index = incidents.fields.findIndex((field) => field.incidentId === incident.id);
    if (index >= 0) incidents.remove(index);
    else addIncidents([incident]);
  };

  const showErrors = (error) => {
    const unmatched = applyServerErrors(error, setError, Object.keys(emptyHandoff(user)));
    setFormErrors(unmatched.length ? unmatched : [error.message]);
    window.scrollTo({ top: 0 });
  };

  const saveDraft = async (values) => {
    setFormErrors([]);
    try {
      const saved = await save.mutateAsync(toRequestBody(values));
      toast.success('Draft saved.');
      navigate(`/handoffs/${saved.id}`);
    } catch (error) {
      showErrors(error);
    }
  };

  const saveAndPublish = async (values) => {
    setFormErrors([]);
    // A draft may be incomplete. A published handoff may not.
    if (!values.summary) setError('summary', { message: 'Write a summary before publishing.' }, { shouldFocus: true });
    if (!values.incidents.length) setError('incidents', { message: 'Select at least one unresolved incident.' });
    if (!values.summary || !values.incidents.length) return;

    let saved;
    try {
      saved = await save.mutateAsync(toRequestBody(values));
    } catch (error) {
      showErrors(error);
      return;
    }
    try {
      await publish.mutateAsync(saved.id);
    } catch (error) {
      toast.error(`Saved as a draft, but not published. ${error.message}`);
    }
    navigate(`/handoffs/${saved.id}`);
  };

  return (
    <form noValidate onSubmit={handleSubmit(saveAndPublish)} className="max-w-5xl space-y-4">
      {formErrors.length > 0 && <FormAlert>{formErrors.join(' ')}</FormAlert>}

      <Panel title="Shift">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Title"
            required
            className="md:col-span-2"
            placeholder="Day shift to night shift: checkout payments"
            error={errors.title}
            {...register('title')}
          />
          <TextField
            label="Shift start"
            type="datetime-local"
            required
            error={errors.shiftStartAt}
            {...register('shiftStartAt')}
          />
          <TextField
            label="Shift end"
            type="datetime-local"
            required
            error={errors.shiftEndAt}
            {...register('shiftEndAt')}
          />
          {can.administer ? (
            <SelectField
              label="Outgoing engineer"
              required
              options={options}
              error={errors.outgoingEngineerId}
              {...register('outgoingEngineerId')}
            />
          ) : (
            <TextField
              label="Outgoing engineer"
              value={handoff?.outgoingEngineer.name ?? user.name}
              readOnly
              hint="You are handing over your own shift."
            />
          )}
          <SelectField
            label="Incoming engineer"
            required
            placeholder="Choose who takes over"
            options={can.administer ? options : options.filter((option) => option.value !== user.id)}
            error={errors.incomingEngineerId}
            {...register('incomingEngineerId')}
          />
        </div>
      </Panel>

      <Panel title="Briefing">
        <div className="grid gap-4 md:grid-cols-2">
          <TextAreaField
            label="Shift summary"
            required
            className="md:col-span-2"
            hint="Needed to publish. Drafts can be saved without it."
            error={errors.summary}
            {...register('summary')}
          />
          <TextAreaField
            label="Focus for the next shift"
            rows={3}
            error={errors.operationalFocus}
            {...register('operationalFocus')}
          />
          <TextAreaField
            label="Overall blockers"
            rows={3}
            error={errors.blockers}
            {...register('blockers')}
          />
          <TextAreaField
            label="Additional notes"
            className="md:col-span-2"
            rows={2}
            error={errors.notes}
            {...register('notes')}
          />
        </div>
      </Panel>

      <Panel
        title={`Unresolved incidents (${incidents.fields.length} selected)`}
        description="Severity, status, service, assignee and the latest note are captured automatically when you publish."
      >
        {errors.incidents?.message && (
          <p role="alert" className="mb-3 text-crit">
            {errors.incidents.message}
          </p>
        )}
        <SuggestedIncidents
          incidents={missing}
          isOwnShift={outgoingEngineerId === user.id}
          onAdd={addIncidents}
        />
        <IncidentPicker selectedIds={selectedIds} onToggle={toggleIncident} />
        {incidents.fields.length > 0 && (
          <ul className="mt-4 space-y-3" aria-label="Selected incidents">
            {incidents.fields.map((field, index) => (
              <SelectedIncident
                key={field.id}
                field={field}
                index={index}
                register={register}
                errors={errors.incidents?.[index]}
                onRemove={() => incidents.remove(index)}
              />
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Action items"
        description="Specific tasks for the next shift, each with one owner."
        actions={
          <Button
            size="sm"
            icon={Plus}
            onClick={() => actionItems.append({ description: '', ownerId: '', dueAt: '' })}
          >
            Add action
          </Button>
        }
      >
        {errors.actionItems?.message && (
          <p role="alert" className="mb-3 text-crit">
            {errors.actionItems.message}
          </p>
        )}
        {actionItems.fields.length === 0 ? (
          <p className="text-muted">No actions yet. Add one for anything that must not be forgotten.</p>
        ) : (
          <ul className="space-y-4">
            {actionItems.fields.map((field, index) => (
              <li
                key={field.id}
                className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_12rem_13rem_auto]"
              >
                <TextField
                  label={`Task ${index + 1}`}
                  error={errors.actionItems?.[index]?.description}
                  {...register(`actionItems.${index}.description`)}
                />
                <SelectField
                  label="Owner"
                  placeholder="Choose an owner"
                  options={options}
                  error={errors.actionItems?.[index]?.ownerId}
                  {...register(`actionItems.${index}.ownerId`)}
                />
                <TextField
                  label="Due (optional)"
                  type="datetime-local"
                  {...register(`actionItems.${index}.dueAt`)}
                />
                <IconButton
                  icon={Trash2}
                  label={`Remove task ${index + 1}`}
                  onClick={() => actionItems.remove(index)}
                  className="md:mt-7"
                />
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <LiveContinuity control={control} missing={missing} onAdd={addIncidents} />

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" to={handoff ? `/handoffs/${handoff.id}` : '/handoffs'}>
          Cancel
        </Button>
        <Button isLoading={save.isPending} disabled={isPending} onClick={handleSubmit(saveDraft)}>
          Save draft
        </Button>
        <Button type="submit" variant="primary" icon={Send} isLoading={publish.isPending} disabled={isPending}>
          Publish handoff
        </Button>
      </div>
    </form>
  );
}
