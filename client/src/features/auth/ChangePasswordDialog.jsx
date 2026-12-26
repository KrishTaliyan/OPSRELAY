import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { TextField } from '../../components/forms/Fields.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog, DialogActions } from '../../components/ui/Dialog.jsx';
import { useApiMutation } from '../../hooks/useApiMutation.js';
import { api } from '../../lib/apiClient.js';
import { applyServerErrors } from '../../utils/forms.js';
import { newPassword } from './password.js';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword,
    confirmation: z.string(),
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password that is different from the current one.',
  })
  .refine((values) => values.newPassword === values.confirmation, {
    path: ['confirmation'],
    message: 'The two passwords do not match.',
  });

/** A default export, because React.lazy needs one. */
export default function ChangePasswordDialog({ user, onClose }) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmation: '' },
  });
  const { errors } = formState;
  const change = useApiMutation((body) => api.post('/auth/password', body), {
    success: 'Password changed. Your other devices were signed out.',
    onSuccess: onClose,
    onError: (error) => applyServerErrors(error, setError, ['currentPassword', 'newPassword']),
  });

  return (
    <Dialog
      title="Change password"
      description="You stay signed in here. Every other device is signed out."
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={handleSubmit(({ currentPassword, newPassword: password }) =>
          change.mutate({ currentPassword, newPassword: password }),
        )}
        className="space-y-4"
      >
        {/* Lets password managers update the right account. */}
        <input type="text" autoComplete="username" value={user.email} readOnly hidden />
        <TextField
          label="Current password"
          type="password"
          required
          autoComplete="current-password"
          error={errors.currentPassword}
          {...register('currentPassword')}
        />
        <TextField
          label="New password"
          type="password"
          required
          autoComplete="new-password"
          hint="At least 10 characters."
          error={errors.newPassword}
          {...register('newPassword')}
        />
        <TextField
          label="Repeat new password"
          type="password"
          required
          autoComplete="new-password"
          error={errors.confirmation}
          {...register('confirmation')}
        />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={change.isPending}>
            Change password
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
