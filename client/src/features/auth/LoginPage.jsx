import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation } from 'react-router';
import * as z from 'zod';
import { FormAlert, PageLoader } from '../../components/feedback/States.jsx';
import { TextField } from '../../components/forms/Fields.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useAuthOptions, useLogin, useSession } from './api.js';
import { AuthLayout } from './AuthLayout.jsx';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
});

const DEMO_ROLES = {
  VIEWER: ['Viewer', 'Can see everything, but change nothing.'],
  ENGINEER: ['Engineer', 'Can also report incidents and hand over shifts.'],
};

export function LoginPage() {
  useDocumentTitle('Sign in');
  const { data: user, isPending } = useSession();
  const login = useLogin();
  const { data: options } = useAuthOptions();
  const demoAccounts = options?.demoAccounts ?? [];
  const location = useLocation();
  const { register, handleSubmit, setValue, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  if (isPending) return <PageLoader label="Restoring your session" />;
  if (user) return <Navigate to={location.state?.from ?? '/'} replace />;

  return (
    <AuthLayout title="Welcome back" description="Sign in to pick up where your team is.">
      <form
        noValidate
        onSubmit={handleSubmit((values) => login.mutate(values))}
        className="mt-7 space-y-4"
      >
        {login.isError && <FormAlert>{login.error.message}</FormAlert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          autoFocus
          error={formState.errors.email}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={formState.errors.password}
          {...register('password')}
        />
        <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={login.isPending}>
          Sign in
        </Button>
      </form>
      {options?.canSignUp && (
        <p className="mt-5 text-muted">
          New here?{' '}
          <Link to="/signup" className="link font-medium">
            Create an account
          </Link>
        </p>
      )}

      {demoAccounts.length > 0 && (
        <section aria-label="Demo accounts" className="mt-6 border-t border-line pt-5">
          <h2 className="text-sm font-semibold">Just looking? Use a demo account</h2>
          <ul className="mt-2 space-y-2">
            {demoAccounts.map(({ email, role, password }) => (
              <li key={email} className="card p-4 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{DEMO_ROLES[role][0]}</p>
                  <Button
                    size="sm"
                    aria-label={`Use the ${DEMO_ROLES[role][0].toLowerCase()} account`}
                    onClick={() => {
                      setValue('email', email, { shouldValidate: true });
                      setValue('password', password, { shouldValidate: true });
                    }}
                  >
                    Use this account
                  </Button>
                </div>
                <p className="text-muted">{DEMO_ROLES[role][1]}</p>
                <p className="mt-2 font-mono">{email}</p>
                <p className="font-mono">{password}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AuthLayout>
  );
}
