import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LoginPage } from '../src/features/auth/LoginPage.jsx';
import { RequireAuth, RequireRole } from '../src/features/auth/RequireAuth.jsx';
import { ApiError } from '../src/lib/apiClient.js';
import { maya, mockApi, renderRoutes, viewer } from './support/render.jsx';

const signedOut = new ApiError({ status: 401, code: 'UNAUTHENTICATED', message: 'Please sign in.' });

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
    const api = mockApi({ 'GET /auth/me': signedOut });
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
      'GET /auth/me': signedOut,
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

describe('protected routes', () => {
  it('shows a loading state, then asks for sign-in, then returns to the requested page', async () => {
    mockApi({ 'GET /auth/me': signedOut, 'POST /auth/login': { user: maya } });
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
