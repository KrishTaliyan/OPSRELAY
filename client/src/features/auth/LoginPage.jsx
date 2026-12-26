import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation } from 'react-router';
import * as z from 'zod';
import { FormAlert, PageLoader } from '../../components/feedback/States.jsx';
import { TextField } from '../../components/forms/Fields.jsx';
import { BrandMark } from '../../components/layout/Brand.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useLogin, useSession } from './api.js';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
});

const DEMO_ACCOUNTS = [
  ['Administrator', 'admin@opsrelay.local'],
  ['Engineer A', 'engineer1@opsrelay.local'],
  ['Engineer B', 'engineer2@opsrelay.local'],
  ['Viewer', 'viewer@opsrelay.local'],
];

export function LoginPage() {
  useDocumentTitle('Sign in');
  const { data: user, isPending } = useSession();
  const login = useLogin();
  const location = useLocation();
  const { register, handleSubmit, setValue, setFocus, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  if (isPending) return <PageLoader label="Restoring your session" />;
  if (user) return <Navigate to={location.state?.from ?? '/'} replace />;

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3">
          <BrandMark className="size-9" />
          <h1 className="text-2xl font-semibold tracking-tight">OpsRelay</h1>
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Every incident has an owner.
          <br />
          Every handoff has context.
        </p>

        <form
          noValidate
          onSubmit={handleSubmit((values) => login.mutate(values))}
          className="mt-7 space-y-4 rounded-lg border border-line bg-surface p-5"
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
          <Button type="submit" variant="primary" className="w-full" isLoading={login.isPending}>
            Sign in
          </Button>
        </form>

        {/* Removed from production builds. */}
        {import.meta.env.DEV && (
          <div className="mt-5 text-[13px] text-muted">
            <p>Demo accounts use the SEED_PASSWORD from your .env file:</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map(([label, email]) => (
                <Button
                  key={email}
                  size="sm"
                  onClick={() => {
                    setValue('email', email, { shouldValidate: true });
                    setFocus('password');
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
