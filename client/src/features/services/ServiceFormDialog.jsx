import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { QueriesState } from '../../components/feedback/States.jsx';
import { SelectField, TextAreaField, TextField } from '../../components/forms/Fields.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog, DialogActions } from '../../components/ui/Dialog.jsx';
import { toPersonOptions } from '../../lib/options.js';
import { applyServerErrors } from '../../utils/forms.js';
import { useOperators } from '../team/api.js';
import { useSaveService } from './api.js';

const schema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters.').max(80, 'Use 80 characters or fewer.'),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens.')
    .max(80),
  description: z.string().trim().min(10, 'Use at least 10 characters.').max(1000),
  ownerId: z.string().min(1, 'Choose an owner.'),
});

const slugify = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function ServiceFormDialog({ service, onClose }) {
  const operators = useOperators();
  return (
    <Dialog title={service ? 'Edit service' : 'Add service'} onClose={onClose}>
      <QueriesState queries={[operators]}>
        {(people) => <Fields service={service} people={people} onClose={onClose} />}
      </QueriesState>
    </Dialog>
  );
}

function Fields({ service, people, onClose }) {
  const { register, handleSubmit, setError, setValue, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: service?.name ?? '',
      slug: service?.slug ?? '',
      description: service?.description ?? '',
      ownerId: service?.owner?.id ?? '',
    },
  });
  const { errors, dirtyFields } = formState;
  const save = useSaveService(service?.id, {
    onSuccess: onClose,
    onError: (error) => applyServerErrors(error, setError, Object.keys(schema.shape)),
  });

  // Suggest a slug while naming a new service, until the slug is edited by hand.
  const nameField = register('name', {
    onChange: (event) => {
      if (!service && !dirtyFields.slug) setValue('slug', slugify(event.target.value));
    },
  });

  return (
    <form noValidate onSubmit={handleSubmit((values) => save.mutate(values))} className="space-y-4">
      <TextField label="Name" required error={errors.name} {...nameField} />
      <TextField
        label="Slug"
        required
        hint="A short, unique identifier."
        error={errors.slug}
        {...register('slug')}
      />
      <TextAreaField label="Description" required rows={3} error={errors.description} {...register('description')} />
      <SelectField
        label="Owner"
        required
        placeholder="Choose an owner"
        options={toPersonOptions(people)}
        error={errors.ownerId}
        {...register('ownerId')}
      />
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" isLoading={save.isPending}>
          {service ? 'Save changes' : 'Add service'}
        </Button>
      </DialogActions>
    </form>
  );
}
