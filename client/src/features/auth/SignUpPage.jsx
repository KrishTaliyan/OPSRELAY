import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate } from 'react-router';
import * as z from 'zod';
import { FormAlert, PageLoader } from '../../components/feedback/States.jsx';
import { TextField } from '../../components/forms/Fields.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { applyServerErrors } from '../../utils/forms.js';
import { useSession, useSignUp } from './api.js';
import { AuthLayout } from './AuthLayout.jsx';
import { newPassword } from './password.js';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80, 'Use 80 characters or fewer.'),
  email: z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address.')),
  password: newPassword,
});

export function SignUpPage() {
  useDocumentTitle('Create account');
  const { data: user, isPending } = useSession();
  const signUp = useSignUp();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const { errors } = formState;

  if (isPending) return <PageLoader label="Restoring your session" />;
  if (user) return <Navigate to="/" replace />;

  return (
    <AuthLayout title="Create your account" description="You start as a viewer and can see everything right away.">
      <form
        noValidate
        onSubmit={handleSubmit((values) =>
          signUp.mutate(values, { onError: (error) => applyServerErrors(error, setError, Object.keys(values)) }),
        )}
        className="mt-7 space-y-4"
      >
        {signUp.isError && <FormAlert>{signUp.error.message}</FormAlert>}
        <TextField label="Name" autoComplete="name" autoFocus error={errors.name} {...register('name')} />
        <TextField label="Email" type="email" autoComplete="username" error={errors.email} {...register('email')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters."
          error={errors.password}
          {...register('password')}
        />
        <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={signUp.isPending}>
          Create account
        </Button>
      </form>
      <p className="mt-5 text-muted">
        Already have an account?{' '}
        <Link to="/login" className="link font-medium">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
