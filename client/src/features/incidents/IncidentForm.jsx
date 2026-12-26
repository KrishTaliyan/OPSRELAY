import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { FormAlert, QueriesState } from '../../components/feedback/States.jsx';
import { SelectField, TextAreaField, TextField } from '../../components/forms/Fields.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { ENVIRONMENT, SEVERITY, toOptions, toPersonOptions } from '../../lib/options.js';
import { applyServerErrors, splitTags } from '../../utils/forms.js';
import { toServiceOptions, useServices } from '../services/api.js';
import { useOperators } from '../team/api.js';

const schema = z.object({
  title: z.string().trim().min(5, 'Use at least 5 characters.').max(160, 'Use 160 characters or fewer.'),
  description: z.string().trim().min(10, 'Describe the problem in at least 10 characters.').max(5000),
  serviceId: z.string().min(1, 'Choose the affected service.'),
  environment: z.string().min(1, 'Choose an environment.'),
  severity: z.string().min(1, 'Choose a severity.'),
  assigneeId: z.string(),
  impactDescription: z.string().trim().max(2000, 'Use 2000 characters or fewer.'),
  tags: z
    .string()
    .refine((text) => splitTags(text).length <= 10, 'Use at most 10 tags.')
    .refine((text) => splitTags(text).every((tag) => tag.length <= 30), 'Each tag can have up to 30 characters.'),
});

const EMPTY = {
  title: '',
  description: '',
  serviceId: '',
  environment: 'PRODUCTION',
  severity: '',
  assigneeId: '',
  impactDescription: '',
  tags: '',
};

const toFormValues = (incident) => ({
  title: incident.title,
  description: incident.description,
  serviceId: incident.service.id,
  environment: incident.environment,
  severity: incident.severity,
  assigneeId: incident.assignee?.id ?? '',
  impactDescription: incident.impactDescription,
  tags: incident.tags.join(', '),
});

/** Used for both reporting and editing. When editing, `onSubmit` receives only the changed fields. */
export function IncidentForm(props) {
  const services = useServices({ isActive: true });
  const operators = useOperators();
  return (
    <QueriesState queries={[services, operators]}>
      {({ items }, people) => (
        <Fields {...props} serviceOptions={toServiceOptions(items)} assigneeOptions={toPersonOptions(people)} />
      )}
    </QueriesState>
  );
}

function Fields({ incident, onSubmit, isPending, submitLabel, cancelTo, serviceOptions, assigneeOptions }) {
  const [formErrors, setFormErrors] = useState([]);
  const permissions = incident?.permissions;
  const isScopeLocked = permissions ? !permissions.canEditScope : false;

  // The current service and assignee stay selectable even if they have been deactivated since.
  const services =
    incident && !serviceOptions.some((option) => option.value === incident.service.id)
      ? [{ value: incident.service.id, label: incident.service.name }, ...serviceOptions]
      : serviceOptions;
  const assignees =
    incident?.assignee && !assigneeOptions.some((option) => option.value === incident.assignee.id)
      ? [...toPersonOptions([incident.assignee]), ...assigneeOptions]
      : assigneeOptions;

  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: incident ? toFormValues(incident) : EMPTY,
  });
  const { errors, dirtyFields, isDirty } = formState;

  const submit = handleSubmit((values) => {
    setFormErrors([]);
    const body = { ...values, tags: splitTags(values.tags), assigneeId: values.assigneeId || null };
    const payload = incident
      ? Object.fromEntries(Object.entries(body).filter(([key]) => dirtyFields[key]))
      : body;
    onSubmit(payload, (error) => setFormErrors(applyServerErrors(error, setError, Object.keys(EMPTY))));
  });

  return (
    <form noValidate onSubmit={submit} className="max-w-3xl space-y-4">
      {formErrors.length > 0 && <FormAlert>{formErrors.join(' ')}</FormAlert>}
      <Panel title="What is happening">
        <div className="space-y-4">
          <TextField
            label="Title"
            required
            placeholder="Checkout payments stuck in pending state"
            error={errors.title}
            {...register('title')}
          />
          <TextAreaField
            label="Description"
            required
            rows={5}
            hint="What you observed, and when it started."
            error={errors.description}
            {...register('description')}
          />
          <TextAreaField
            label="Impact"
            rows={3}
            hint="Who is affected, and how."
            error={errors.impactDescription}
            {...register('impactDescription')}
          />
        </div>
      </Panel>

      <Panel title="Classification and ownership">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Affected service"
            required
            placeholder="Choose a service"
            options={services}
            disabled={isScopeLocked}
            hint={isScopeLocked ? 'Only administrators can change this.' : undefined}
            error={errors.serviceId}
            {...register('serviceId')}
          />
          <SelectField
            label="Environment"
            required
            options={toOptions(ENVIRONMENT)}
            disabled={isScopeLocked}
            hint={isScopeLocked ? 'Only administrators can change this.' : undefined}
            error={errors.environment}
            {...register('environment')}
          />
          <SelectField
            label="Severity"
            required
            placeholder="Choose a severity"
            options={toOptions(SEVERITY)}
            hint={
              incident
                ? 'The SLA deadline was fixed when the incident was reported and will not move.'
                : 'Sets the SLA target.'
            }
            error={errors.severity}
            {...register('severity')}
          />
          <SelectField
            label="Assignee"
            placeholder="Unassigned"
            options={assignees}
            disabled={permissions ? !permissions.canReassign : false}
            hint={
              permissions && !permissions.canReassign
                ? 'Claim this incident first to assign it to someone else.'
                : undefined
            }
            error={errors.assigneeId}
            {...register('assigneeId')}
          />
          <TextField
            label="Tags"
            className="sm:col-span-2"
            placeholder="checkout, queue"
            hint="Separate tags with commas."
            error={errors.tags}
            {...register('tags')}
          />
        </div>
      </Panel>

      <div className="flex justify-end gap-2">
        <Button to={cancelTo}>Cancel</Button>
        <Button type="submit" variant="primary" isLoading={isPending} disabled={Boolean(incident) && !isDirty}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
