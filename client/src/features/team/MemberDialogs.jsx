import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { SelectField, TextField } from '../../components/forms/Fields.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog, Dialog, DialogActions } from '../../components/ui/Dialog.jsx';
import { ROLE, toOptions } from '../../lib/options.js';
import { plural } from '../../utils/format.js';
import { applyServerErrors } from '../../utils/forms.js';
import { newPassword } from '../auth/password.js';
import { useCreateMember, useResetPassword, useUpdateMember } from './api.js';

const name = z.string().trim().min(2, 'Use at least 2 characters.').max(80, 'Use 80 characters or fewer.');

const createSchema = z.object({
  name,
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
  password: newPassword,
  role: z.string(),
});

export function AddMemberDialog({ onClose }) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(createSchema),
    defaultValues: { name: '', email: '', password: '', role: 'ENGINEER' },
  });
  const { errors } = formState;
  const create = useCreateMember({
    onSuccess: onClose,
    onError: (error) => applyServerErrors(error, setError, Object.keys(createSchema.shape)),
  });

  return (
    <Dialog
      title="Add team member"
      description="OpsRelay does not send email. Give them the password through a secure channel."
      onClose={onClose}
    >
      <form noValidate onSubmit={handleSubmit((values) => create.mutate(values))} className="space-y-4">
        <TextField label="Name" required autoComplete="off" error={errors.name} {...register('name')} />
        <TextField
          label="Email"
          type="email"
          required
          autoComplete="off"
          error={errors.email}
          {...register('email')}
        />
        <TextField
          label="Initial password"
          type="password"
          required
          autoComplete="new-password"
          hint="At least 10 characters."
          error={errors.password}
          {...register('password')}
        />
        <SelectField label="Role" options={toOptions(ROLE)} {...register('role')} />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={create.isPending}>
            Add member
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

const editSchema = z.object({ name, role: z.string() });

export function EditMemberDialog({ member, isSelf, onClose }) {
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(editSchema),
    defaultValues: { name: member.name, role: member.role },
  });
  const update = useUpdateMember({ onSuccess: onClose });

  return (
    <Dialog title={`Edit ${member.name}`} description={member.email} onClose={onClose}>
      <form
        noValidate
        onSubmit={handleSubmit((values) => update.mutate({ id: member.id, ...values }))}
        className="space-y-4"
      >
        <TextField label="Name" required error={formState.errors.name} {...register('name')} />
        <SelectField
          label="Role"
          options={isSelf ? [{ value: member.role, label: ROLE[member.role] }] : toOptions(ROLE)}
          hint={isSelf ? 'You cannot change your own role.' : 'Applies immediately, even if they are signed in.'}
          {...register('role')}
        />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={update.isPending}>
            Save changes
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

const resetSchema = z.object({ password: newPassword });

export function ResetPasswordDialog({ member, onClose }) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '' },
  });
  const reset = useResetPassword({
    onSuccess: onClose,
    onError: (error) => applyServerErrors(error, setError, ['password']),
  });

  return (
    <Dialog
      title={`Reset password for ${member.name}`}
      description="They are signed out everywhere. Give them the new password through a secure channel."
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={handleSubmit(({ password }) => reset.mutate({ id: member.id, password }))}
        className="space-y-4"
      >
        <TextField
          label="New password"
          type="password"
          required
          autoComplete="new-password"
          hint="At least 10 characters. Ask them to change it after signing in."
          error={formState.errors.password}
          {...register('password')}
        />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={reset.isPending}>
            Reset password
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function DeactivateMemberDialog({ member, onClose }) {
  const update = useUpdateMember({
    success: `${member.name} can no longer sign in.`,
    onSuccess: onClose,
    onError: onClose,
  });
  return (
    <ConfirmDialog
      title={`Deactivate ${member.name}?`}
      confirmLabel="Deactivate"
      isPending={update.isPending}
      onConfirm={() => update.mutate({ id: member.id, isActive: false })}
      onClose={onClose}
    >
      They are signed out immediately and cannot sign in again. Their history is kept.
      {member.activeIncidentCount > 0 && (
        <p className="mt-3 text-warn">
          {plural(member.activeIncidentCount, 'active incident')} will stay assigned to them until reassigned.
        </p>
      )}
    </ConfirmDialog>
  );
}
