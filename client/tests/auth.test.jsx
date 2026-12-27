import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ThemeToggle } from '../src/components/layout/ThemeToggle.jsx';
import { LoginPage } from '../src/features/auth/LoginPage.jsx';
import { RequireAuth, RequireRole } from '../src/features/auth/RequireAuth.jsx';
import { SignUpPage } from '../src/features/auth/SignUpPage.jsx';
import { ApiError } from '../src/lib/apiClient.js';
import { maya, mockApi, renderRoutes, viewer } from './support/render.jsx';

const signedOut = new ApiError({ status: 401, code: 'UNAUTHENTICATED', message: 'Please sign in.' });

const signedOutApi = { 'GET /auth/me': signedOut, 'GET /auth/options': { canSignUp: false, demoAccounts: [] } };

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: <p>Overview page</p> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/incidents', element: <p>Incident list</p> },
      { path: '/unauthorized', element: <p>No access</p> },
      {
        element: <RequireRole roles={['ADMIN', 'ENGINEER']} />,
        children: [{ path: '/incidents/new', element: <p>Report form</p> }],
      },
    ],
  },
];

describe('login form', () => {
  it('explains invalid input without contacting the server', async () => {
    const api = mockApi({ ...signedOutApi });
    renderRoutes(routes, { path: '/login' });
    await userEvent.type(await screen.findByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter a valid email address.')).toBeVisible();
    expect(screen.getByText('Enter your password.')).toBeVisible();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows the server message when sign-in fails', async () => {
    mockApi({
      ...signedOutApi,
      'POST /auth/login': new ApiError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      }),
    });
    renderRoutes(routes, { path: '/login' });
    await userEvent.type(await screen.findByLabelText('Email'), maya.email);
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });
});

describe('demo accounts', () => {
  it('shows the details and fills them in', async () => {
    const account = { email: 'viewer@opsrelay.local', role: 'VIEWER', password: 'demo-password' };
    const api = mockApi({
      ...signedOutApi,
      'GET /auth/options': { canSignUp: false, demoAccounts: [account] },
      'POST /auth/login': { user: viewer },
    });
    renderRoutes(routes, { path: '/login' });
    expect(await screen.findByText(account.email)).toBeVisible();
    expect(screen.getByText(account.password)).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Use the viewer account' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Overview page')).toBeVisible();
    expect(api.post).toHaveBeenCalledWith('/auth/login', { email: account.email, password: account.password });
  });

  it('shows nothing when the server offers no demo', async () => {
    const api = mockApi(signedOutApi);
    renderRoutes(routes, { path: '/login' });
    await screen.findByLabelText('Email');
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/auth/options'));
    expect(screen.queryByRole('region', { name: 'Demo accounts' })).not.toBeInTheDocument();
  });
});

describe('front page', () => {
  const front = [
    { element: <RequireAuth />, children: [{ path: '/', element: <p>Your home page</p> }] },
    { path: '/login', element: <LoginPage /> },
    { path: '/signup', element: <SignUpPage /> },
  ];
  const openApi = { ...signedOutApi, 'GET /auth/options': { canSignUp: true, demoAccounts: [] } };

  it('introduces the product to visitors, and leads them to a new account', async () => {
    const api = mockApi({ ...openApi, 'POST /auth/signup': { user: viewer } });
    renderRoutes(front, { path: '/' });
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Hand over the shift');
    await userEvent.click((await screen.findAllByRole('link', { name: 'Create account' }))[0]);

    await userEvent.type(await screen.findByLabelText('Name'), 'Priya Nair');
    await userEvent.type(screen.getByLabelText('Email'), viewer.email);
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Use at least 10 characters.')).toBeVisible();
    expect(api.post).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Password'), '-but-longer');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Your home page')).toBeVisible();
  });

  it('shows the server message when an email is taken', async () => {
    const taken = {
      status: 409,
      code: 'DUPLICATE',
      message: 'This email is already in use.',
      details: [{ path: 'email', message: 'Already in use.' }],
    };
    mockApi({ ...openApi, 'POST /auth/signup': new ApiError(taken) });
    renderRoutes(front, { path: '/signup' });
    await userEvent.type(await screen.findByLabelText('Name'), 'Priya Nair');
    await userEvent.type(screen.getByLabelText('Email'), viewer.email);
    await userEvent.type(screen.getByLabelText('Password'), 'a-long-password');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(taken.message);
    expect(screen.getByLabelText('Email')).toBeInvalid();
  });

  it('does not offer sign-up when it is switched off', async () => {
    const api = mockApi(signedOutApi);
    renderRoutes(front, { path: '/' });
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/auth/options'));
    expect(screen.queryByRole('link', { name: 'Create account' })).not.toBeInTheDocument();
  });

  it('gives signed-in people their home page instead', async () => {
    mockApi({});
    renderRoutes(front, { path: '/', user: maya });
    expect(await screen.findByText('Your home page')).toBeVisible();
  });
});

describe('theme', () => {
  it('switches and remembers the choice', async () => {
    window.matchMedia = () => ({ matches: true });
    document.documentElement.dataset.theme = 'dark';
    renderRoutes([{ path: '/', element: <ThemeToggle /> }]);
    await userEvent.click(screen.getByRole('button', { name: 'Switch to the light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('opsrelay.theme')).toBe('light');
    expect(screen.getByRole('button', { name: 'Switch to the dark theme' })).toBeVisible();
  });
});

describe('protected routes', () => {
  it('shows a loading state, then asks for sign-in, then returns to the requested page', async () => {
    mockApi({ ...signedOutApi, 'POST /auth/login': { user: maya } });
    const { router } = renderRoutes(routes, { path: '/incidents' });
    expect(screen.getByRole('status')).toHaveTextContent('Restoring your session');

    await userEvent.type(await screen.findByLabelText('Email'), maya.email);
    await userEvent.type(screen.getByLabelText('Password'), 'correct-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Incident list')).toBeVisible();
    expect(router.state.location.pathname).toBe('/incidents');
  });

  it('offers a retry instead of signing out when the server cannot be reached', async () => {
    let attempts = 0;
    mockApi({
      'GET /auth/me': () => {
        attempts += 1;
        return attempts === 1
          ? new ApiError({ code: 'NETWORK_ERROR', message: 'Cannot reach OpsRelay.' })
          : { user: maya };
      },
    });
    renderRoutes(routes, { path: '/incidents' });
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Incident list')).toBeVisible();
  });

  it('keeps viewers out of pages that change data', async () => {
    const { router } = renderRoutes(routes, { path: '/incidents/new', user: viewer });
    await waitFor(() => expect(router.state.location.pathname).toBe('/unauthorized'));
    expect(screen.queryByText('Report form')).not.toBeInTheDocument();
  });
});
