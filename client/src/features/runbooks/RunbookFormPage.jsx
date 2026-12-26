import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';
import * as z from 'zod';
import { QueriesState } from '../../components/feedback/States.jsx';
import { SelectField, TextAreaField, TextField } from '../../components/forms/Fields.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { applyServerErrors, splitLines } from '../../utils/forms.js';
import { toServiceOptions, useServices } from '../services/api.js';
import { useRunbook, useSaveRunbook } from './api.js';

const LISTS = {
  symptoms: 'Symptoms',
  possibleCauses: 'Possible causes',
  investigationSteps: 'Investigation steps',
  mitigationSteps: 'Mitigation steps',
  verificationSteps: 'Verification steps',
};

const lines = z
  .string()
  .refine((text) => splitLines(text).length > 0, 'Add at least one entry.')
  .refine((text) => splitLines(text).length <= 30, 'Use at most 30 entries.')
  .refine((text) => splitLines(text).every((line) => line.length <= 500), 'Each entry can have up to 500 characters.');

const schema = z.object({
  title: z.string().trim().min(5, 'Use at least 5 characters.').max(160),
  serviceId: z.string().min(1, 'Choose a service.'),
  description: z.string().trim().min(10, 'Use at least 10 characters.').max(2000),
  ...Object.fromEntries(Object.keys(LISTS).map((key) => [key, lines])),
});

export function CreateRunbookPage() {
  const services = useServices();
  return (
    <QueriesState queries={[services]}>{({ items }) => <RunbookForm services={items} />}</QueriesState>
  );
}

export function EditRunbookPage() {
  const { id } = useParams();
  const services = useServices();
  const runbook = useRunbook(id);
  return (
    <QueriesState queries={[services, runbook]}>
      {({ items }, data) => <RunbookForm services={items} runbook={data} />}
    </QueriesState>
  );
}

function RunbookForm({ services, runbook }) {
  const navigate = useNavigate();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: runbook?.title ?? '',
      serviceId: runbook?.service.id ?? '',
      description: runbook?.description ?? '',
      ...Object.fromEntries(Object.keys(LISTS).map((key) => [key, runbook?.[key].join('\n') ?? ''])),
    },
  });
  const { errors } = formState;
  const save = useSaveRunbook(runbook?.id, {
    onSuccess: (saved) => navigate(`/runbooks/${saved.id}`),
    onError: (error) => applyServerErrors(error, setError, Object.keys(schema.shape)),
  });

  const submit = handleSubmit((values) =>
    save.mutate({
      ...values,
      ...Object.fromEntries(Object.keys(LISTS).map((key) => [key, splitLines(values[key])])),
    }),
  );

  return (
    <>
      <PageHeader
        title={runbook ? 'Edit runbook' : 'Write runbook'}
        crumbs={[
          { label: 'Runbooks', to: '/runbooks' },
          ...(runbook ? [{ label: runbook.title, to: `/runbooks/${runbook.id}` }] : []),
        ]}
      />
      <form noValidate onSubmit={submit} className="max-w-3xl space-y-4">
        <Panel>
          <div className="space-y-4">
            <TextField label="Title" required error={errors.title} {...register('title')} />
            <SelectField
              label="Service"
              required
              placeholder="Choose a service"
              options={toServiceOptions(services)}
              error={errors.serviceId}
              {...register('serviceId')}
            />
            <TextAreaField
              label="When to use it"
              required
              rows={3}
              error={errors.description}
              {...register('description')}
            />
          </div>
        </Panel>
        <Panel title="Procedure" description="Write one entry per line. Never include passwords or keys.">
          <div className="space-y-4">
            {Object.entries(LISTS).map(([key, label]) => (
              <TextAreaField key={key} label={label} required error={errors[key]} {...register(key)} />
            ))}
          </div>
        </Panel>
        <div className="flex justify-end gap-2">
          <Button to={runbook ? `/runbooks/${runbook.id}` : '/runbooks'}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={save.isPending}>
            Save runbook
          </Button>
        </div>
      </form>
    </>
  );
}
