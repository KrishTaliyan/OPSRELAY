import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Navigate, useNavigate, useParams } from 'react-router';
import * as z from 'zod';
import { FormAlert, QueriesState } from '../../components/feedback/States.jsx';
import { SelectField, TextAreaField, TextField } from '../../components/forms/Fields.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button, IconButton } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { ACTION_STATUS, toOptions, toPersonOptions } from '../../lib/options.js';
import { fromLocalInput, toLocalInput } from '../../utils/format.js';
import { applyServerErrors } from '../../utils/forms.js';
import { useIncident } from '../incidents/api.js';
import { useOperators } from '../team/api.js';
import { usePostmortem, useSavePostmortem } from './api.js';

const longText = z.string().trim().max(5000, 'Use 5000 characters or fewer.');

const schema = z.object({
  summary: longText.min(10, 'Summarise what happened in at least 10 characters.'),
  impact: longText,
  rootCause: longText,
  resolution: longText,
  lessonsLearned: longText,
  actionItems: z.array(
    z.object({
      itemId: z.string().optional(),
      description: z.string().trim().min(3, 'Describe the task.').max(500),
      ownerId: z.string().min(1, 'Choose an owner.'),
      dueAt: z.string(),
      status: z.string(),
    }),
  ),
});

const SECTIONS = [
  ['summary', 'Summary', 'What happened, in a few sentences.'],
  ['impact', 'Impact', 'Who was affected, how, and for how long.'],
  ['rootCause', 'Root cause', 'Describe the system, not the person.'],
  ['resolution', 'Resolution', 'What fixed it.'],
  ['lessonsLearned', 'Lessons learned', 'What went well, and what should change.'],
];

const toFormValues = (postmortem) => ({
  ...Object.fromEntries(SECTIONS.map(([key]) => [key, postmortem?.[key] ?? ''])),
  actionItems: (postmortem?.actionItems ?? []).map((item) => ({
    itemId: item.id,
    description: item.description,
    ownerId: item.owner?.id ?? '',
    dueAt: toLocalInput(item.dueAt),
    status: item.status,
  })),
});

export function PostmortemFormPage() {
  const { id } = useParams();
  const queries = [useIncident(id), usePostmortem(id), useOperators()];
  return (
    <QueriesState queries={queries}>
      {(incident, postmortem, people) => {
        const isAllowed = postmortem ? postmortem.permissions.canEdit : incident.permissions.canCreatePostmortem;
        return isAllowed ? (
          <PostmortemForm incident={incident} postmortem={postmortem} people={people} />
        ) : (
          <Navigate to={`/incidents/${id}/postmortem`} replace />
        );
      }}
    </QueriesState>
  );
}

function PostmortemForm({ incident, postmortem, people }) {
  const navigate = useNavigate();
  const [formErrors, setFormErrors] = useState([]);
  const isCompleted = postmortem?.status === 'COMPLETED';
  const viewPath = `/incidents/${incident.id}/postmortem`;

  const { register, control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(postmortem),
  });
  const { errors } = formState;
  const actionItems = useFieldArray({ control, name: 'actionItems' });
  // Owners who have been deactivated since stay selectable, so saving does not lose them.
  const currentOwners = (postmortem?.actionItems ?? []).map((item) => item.owner).filter(Boolean);
  const owners = new Map([...currentOwners, ...people].map((person) => [person.id, person]));
  const ownerOptions = toPersonOptions([...owners.values()]);
  const save = useSavePostmortem(incident.id, postmortem?.id, {
    onSuccess: () => navigate(viewPath),
    onError: (error) => setFormErrors(applyServerErrors(error, setError, Object.keys(schema.shape))),
  });

  const submitAs = (status) =>
    handleSubmit((values) => {
      setFormErrors([]);
      save.mutate({
        ...values,
        status,
        actionItems: values.actionItems.map(({ itemId, dueAt, ...item }) => ({
          ...(itemId && { id: itemId }),
          ...item,
          dueAt: fromLocalInput(dueAt),
        })),
      });
    });
  const isSaving = (status) => save.isPending && save.variables.status === status;

  return (
    <>
      <PageHeader
        title={postmortem ? 'Edit postmortem' : 'Write postmortem'}
        crumbs={[
          { label: 'Incidents', to: '/incidents' },
          { label: incident.incidentNumber, to: `/incidents/${incident.id}` },
        ]}
        description={incident.title}
      />
      <form noValidate onSubmit={submitAs('COMPLETED')} className="max-w-3xl space-y-4">
        {formErrors.length > 0 && <FormAlert>{formErrors.join(' ')}</FormAlert>}
        <Panel title="What happened" description="A draft needs only a summary. Every section is needed to complete it.">
          <div className="space-y-4">
            {SECTIONS.map(([key, label, hint]) => (
              <TextAreaField
                key={key}
                label={label}
                hint={hint}
                required={key === 'summary'}
                error={errors[key]}
                {...register(key)}
              />
            ))}
          </div>
        </Panel>
        <Panel
          title="Follow-up actions"
          description="What will stop this from happening again."
          actions={
            <Button
              size="sm"
              icon={Plus}
              onClick={() => actionItems.append({ description: '', ownerId: '', dueAt: '', status: 'PENDING' })}
            >
              Add action
            </Button>
          }
        >
          {actionItems.fields.length === 0 ? (
            <p className="text-muted">No follow-up actions yet.</p>
          ) : (
            <ul className="space-y-5">
              {actionItems.fields.map((field, index) => (
                <li key={field.id} className="grid items-start gap-3 sm:grid-cols-3">
                  <div className="flex items-start gap-2 sm:col-span-3">
                    <TextField
                      label={`Action ${index + 1}`}
                      className="flex-1"
                      error={errors.actionItems?.[index]?.description}
                      {...register(`actionItems.${index}.description`)}
                    />
                    <IconButton
                      icon={Trash2}
                      label={`Remove action ${index + 1}`}
                      className="mt-7"
                      onClick={() => actionItems.remove(index)}
                    />
                  </div>
                  <SelectField
                    label="Owner"
                    placeholder="Choose an owner"
                    options={ownerOptions}
                    error={errors.actionItems?.[index]?.ownerId}
                    {...register(`actionItems.${index}.ownerId`)}
                  />
                  <SelectField
                    label="Status"
                    options={toOptions(ACTION_STATUS)}
                    {...register(`actionItems.${index}.status`)}
                  />
                  <TextField
                    label="Due (optional)"
                    type="datetime-local"
                    {...register(`actionItems.${index}.dueAt`)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" to={postmortem ? viewPath : `/incidents/${incident.id}`}>
            Cancel
          </Button>
          {!isCompleted && (
            <Button isLoading={isSaving('DRAFT')} disabled={save.isPending} onClick={submitAs('DRAFT')}>
              Save draft
            </Button>
          )}
          <Button type="submit" variant="primary" isLoading={isSaving('COMPLETED')} disabled={save.isPending}>
            {isCompleted ? 'Save changes' : 'Complete postmortem'}
          </Button>
        </div>
      </form>
    </>
  );
}
