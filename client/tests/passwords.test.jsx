import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { UserMenu } from '../src/components/navigation/UserMenu.jsx';
import { TeamPage } from '../src/features/team/TeamPage.jsx';
import { ApiError } from '../src/lib/apiClient.js';
import { daniel, maya, mockApi, renderRoutes } from './support/render.jsx';

describe('changing your own password', () => {
  const open = async (responses) => {
    const api = mockApi(responses);
    renderRoutes([{ path: '/', element: <UserMenu user={maya} /> }], { user: maya });
    await userEvent.click(screen.getByRole('button', { name: /Account menu/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    return { api, dialog: within(await screen.findByRole('dialog')) };
  };
  const fill = async (dialog, current, next, repeated = next) => {
    await userEvent.type(dialog.getByLabelText(/Current password/), current);
    await userEvent.type(dialog.getByLabelText(/^New password/), next);
    await userEvent.type(dialog.getByLabelText(/Repeat new password/), repeated);
    await userEvent.click(dialog.getByRole('button', { name: 'Change password' }));
  };

  it('sends the change and closes', async () => {
    const { api, dialog } = await open({ 'POST /auth/password': { changed: true } });
    await fill(dialog, 'old-password', 'a-brand-new-password');
    expect(await screen.findByText(/Your other devices were signed out/)).toBeVisible();
    expect(api.post).toHaveBeenCalledWith('/auth/password', {
      currentPassword: 'old-password',
      newPassword: 'a-brand-new-password',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('catches a mistyped repetition before sending', async () => {
    const { api, dialog } = await open({});
    await fill(dialog, 'old-password', 'a-brand-new-password', 'a-brand-new-pasword');
    expect(await dialog.findByText('The two passwords do not match.')).toBeVisible();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows a wrong current password next to its field', async () => {
    const { dialog } = await open({
      'POST /auth/password': new ApiError({
        status: 400,
        code: 'INVALID_CREDENTIALS',
        message: 'Your current password is incorrect.',
        details: [{ path: 'currentPassword', message: 'This is not your current password.' }],
      }),
    });
    await fill(dialog, 'wrong', 'a-brand-new-password');
    expect(await dialog.findByText('This is not your current password.')).toBeVisible();
    expect(dialog.getByLabelText(/Current password/)).toBeInvalid();
  });
});

it('lets an administrator reset the password of others, but not their own', async () => {
  const admin = { ...maya, role: 'ADMIN' };
  const member = (user) => ({ ...user, isActive: true, activeIncidentCount: 0 });
  const api = mockApi({
    'GET /users': { items: [member(admin), member(daniel)] },
    [`POST /users/${daniel.id}/password`]: daniel,
  });
  renderRoutes([{ path: '/', element: <TeamPage /> }], { user: admin });

  // jsdom applies no media queries, so the table and the card list are both present.
  const [button] = await screen.findAllByRole('button', { name: `Reset password for ${daniel.name}` });
  expect(screen.queryAllByRole('button', { name: `Reset password for ${admin.name}` })).toHaveLength(0);
  await userEvent.click(button);
  const dialog = within(screen.getByRole('dialog'));
  await userEvent.type(dialog.getByLabelText(/New password/), 'a-brand-new-password');
  await userEvent.click(dialog.getByRole('button', { name: 'Reset password' }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(`/users/${daniel.id}/password`, { password: 'a-brand-new-password' }),
  );
});
