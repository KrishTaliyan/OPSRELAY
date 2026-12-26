import { beforeEach, describe, expect, it } from 'vitest';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/auth.service.js';
import { MISSING_ID, anonymous, as, createUser, useDatabase } from './support/harness.js';

useDatabase();

const OLD = 'correct-horse-battery';
const NEW = 'a-brand-new-password';
let user;

beforeEach(async () => {
  user = await createUser('ENGINEER', { passwordHash: await hashPassword(OLD) });
});

const login = (password) => anonymous().post('/auth/login', { email: user.email, password });
const change = (currentPassword, newPassword) =>
  as(user).post('/auth/password', { currentPassword, newPassword });
const cookieOf = (response) => response.headers['set-cookie'][0].split(';')[0];
const whoAmI = (cookie) => anonymous().get('/auth/me').set('Cookie', cookie);

describe('changing your own password', () => {
  it('replaces the password, ends other sessions and keeps this one', async () => {
    const otherDevice = cookieOf(await login(OLD));
    const response = await change(OLD, NEW);
    expect(response.status).toBe(200);

    expect((await whoAmI(cookieOf(response))).status).toBe(200);
    expect((await whoAmI(otherDevice)).status).toBe(401);
    expect((await login(OLD)).status).toBe(401);
    const signIn = await login(NEW);
    expect(signIn.status).toBe(200);
    expect((await whoAmI(cookieOf(signIn))).status).toBe(200);
  });

  it('needs the current password and an acceptable new one', async () => {
    const wrong = await change('not-my-password', NEW);
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details[0].path).toBe('currentPassword');
    expect((await change(OLD, 'short')).status).toBe(400);
    expect((await change(OLD, 'é'.repeat(40))).status).toBe(400);
    expect((await change(OLD, OLD)).body.error.details[0].path).toBe('newPassword');
    expect((await anonymous().post('/auth/password', { currentPassword: OLD, newPassword: NEW })).status).toBe(401);
    expect((await login(OLD)).status).toBe(200);
  });

  it('accepts only one of two simultaneous changes', async () => {
    const responses = await Promise.all([change(OLD, NEW), change(OLD, `${NEW}-2`)]);
    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect((await User.findById(user.id).lean()).sessionVersion).toBe(1);
  });

  it('limits repeated guesses at the current password', async () => {
    for (let i = 0; i < 5; i += 1) expect((await change('not-my-password', NEW)).status).toBe(400);
    expect((await change(OLD, NEW)).status).toBe(429);
  });
});

describe('resetting a password for someone else', () => {
  it('lets an administrator set a new password and signs the member out', async () => {
    const admin = await createUser('ADMIN');
    const session = cookieOf(await login(OLD));
    const response = await as(admin).post(`/users/${user.id}/password`, { password: NEW });
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|sessionVersion/);

    expect((await whoAmI(session)).status).toBe(401);
    expect((await login(OLD)).status).toBe(401);
    expect((await login(NEW)).status).toBe(200);
  });

  it('is refused for other roles, for oneself and for unknown members', async () => {
    const admin = await createUser('ADMIN');
    const reset = (actor, id) => as(actor).post(`/users/${id}/password`, { password: NEW });
    expect((await reset(user, admin.id)).status).toBe(403);
    expect((await reset(admin, admin.id)).body.error.code).toBe('USE_CHANGE_PASSWORD');
    expect((await reset(admin, MISSING_ID)).status).toBe(404);
  });
});

it('does not revive old sessions when an account is reactivated', async () => {
  const admin = await createUser('ADMIN');
  const session = cookieOf(await login(OLD));
  await as(admin).patch(`/users/${user.id}`, { isActive: false });
  await as(admin).patch(`/users/${user.id}`, { isActive: true });
  expect((await whoAmI(session)).status).toBe(401);
  expect((await login(OLD)).status).toBe(200);
});
