import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/auth.service.js';
import { SESSION_COOKIE } from '../src/utils/session.js';
import { anonymous, as, createUser, useDatabase } from './support/harness.js';

useDatabase();

const PASSWORD = 'correct-horse-battery';
let user;

beforeEach(async () => {
  user = await createUser('ENGINEER', { email: 'eng@test.local', passwordHash: await hashPassword(PASSWORD) });
});

const login = (email, password) => anonymous().post('/auth/login', { email, password });

describe('login', () => {
  it('signs in with an HttpOnly cookie and never returns the hash or token', async () => {
    const response = await login('  ENG@test.local ', PASSWORD);
    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ email: 'eng@test.local', role: 'ENGINEER' });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|token/i);

    const cookie = response.headers['set-cookie'][0];
    expect(cookie).toContain(`${SESSION_COOKIE}=`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await login('eng@test.local', 'wrong-password');
    const unknown = await login('nobody@test.local', PASSWORD);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('rejects an inactive account', async () => {
    await User.updateOne({ _id: user.id }, { isActive: false });
    const response = await login('eng@test.local', PASSWORD);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('rejects MongoDB operators in credentials', async () => {
    const response = await anonymous().post('/auth/login', { email: { $gt: '' }, password: { $gt: '' } });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('limits repeated failures', async () => {
    const app = createApp({ clientDirectory: 'none' });
    const attempt = () =>
      request(app).post('/api/v1/auth/login').send({ email: 'eng@test.local', password: 'wrong-password' });
    for (let i = 0; i < 5; i += 1) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_ATTEMPTS');
  });
});

describe('demo accounts', () => {
  const shown = async () => (await anonymous().get('/auth/options')).body.data.demoAccounts;

  it('shows sign-in details that work', async () => {
    const passwordHash = await hashPassword('demo-password');
    await createUser('ENGINEER', { email: 'engineer1@opsrelay.local', passwordHash });
    await createUser('VIEWER', { email: 'viewer@opsrelay.local', passwordHash });
    const accounts = await shown();
    expect(accounts).toEqual([
      { email: 'viewer@opsrelay.local', role: 'VIEWER', password: 'demo-password' },
      { email: 'engineer1@opsrelay.local', role: 'ENGINEER', password: 'demo-password' },
    ]);
    for (const { email, password } of accounts) expect((await login(email, password)).status).toBe(200);
  });

  it('never shows administrators, inactive accounts or anyone else', async () => {
    await createUser('ADMIN', { email: 'engineer1@opsrelay.local' });
    await createUser('VIEWER', { email: 'viewer@opsrelay.local', isActive: false });
    expect(await shown()).toEqual([]);
  });

  it('keeps visitors from changing the shared password', async () => {
    const demo = await createUser('VIEWER', {
      email: 'viewer@opsrelay.local',
      passwordHash: await hashPassword('demo-password'),
    });
    const body = { currentPassword: 'demo-password', newPassword: 'a-brand-new-password' };
    const response = await as(demo).post('/auth/password', body);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('DEMO_ACCOUNT');
    expect((await login('viewer@opsrelay.local', 'demo-password')).status).toBe(200);
  });

  it('is off unless a password of reasonable length is configured', () => {
    const base = { MONGODB_URI: 'mongodb://localhost/x', JWT_SECRET: 'a'.repeat(40) };
    expect(parseEnv(base).DEMO_PASSWORD).toBe('');
    expect(() => parseEnv({ ...base, DEMO_PASSWORD: 'demo' })).toThrow(/at least 10/);
  });
});

describe('sign-up', () => {
  const details = { name: 'New Person', email: 'New@test.local', password: 'a-long-enough-password' };

  it('creates a viewer and signs them in', async () => {
    expect((await anonymous().get('/auth/options')).body.data.canSignUp).toBe(true);
    const response = await anonymous().post('/auth/signup', details);
    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ name: 'New Person', email: 'new@test.local', role: 'VIEWER' });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash/);

    const cookie = response.headers['set-cookie'][0].split(';')[0];
    expect((await anonymous().get('/auth/me').set('Cookie', cookie)).status).toBe(200);
    expect((await login('new@test.local', details.password)).status).toBe(200);
  });

  it('never lets anyone choose a role, reuse an email or pick a weak password', async () => {
    expect((await anonymous().post('/auth/signup', { ...details, role: 'ADMIN' })).status).toBe(400);
    expect((await anonymous().post('/auth/signup', { ...details, email: 'eng@test.local' })).status).toBe(409);
    expect((await anonymous().post('/auth/signup', { ...details, password: 'short' })).status).toBe(400);
    expect(await User.countDocuments()).toBe(1);
  });

  it('limits how many accounts one visitor can create', async () => {
    const attempt = () => anonymous().post('/auth/signup', { ...details, password: 'short' });
    for (let i = 0; i < 10; i += 1) expect((await attempt()).status).toBe(400);
    expect((await attempt()).status).toBe(429);
  });

  it('is off unless it is switched on', () => {
    const base = { MONGODB_URI: 'mongodb://localhost/x', JWT_SECRET: 'a'.repeat(40) };
    expect(parseEnv(base).ALLOW_SIGNUP).toBe(false);
    expect(() => parseEnv({ ...base, ALLOW_SIGNUP: 'yes' })).toThrow(/true or false/);
  });
});

describe('sessions', () => {
  it('returns the current user', async () => {
    expect((await as(user).get('/auth/me')).body.data.user.id).toBe(user.id);
  });

  it.each(['/auth/me', '/incidents', '/handoffs', '/dashboard/overview', '/users'])(
    'refuses GET %s without a session',
    async (path) => {
      const response = await anonymous().get(path);
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ success: false, error: { code: 'UNAUTHENTICATED' } });
    },
  );

  it('refuses a token signed with another secret', async () => {
    const forged = jwt.sign({}, 'some-other-secret-that-is-long-enough', { subject: user.id, issuer: 'opsrelay' });
    const response = await anonymous().get('/auth/me').set('Cookie', `${SESSION_COOKIE}=${forged}`);
    expect(response.status).toBe(401);
  });

  it('ends existing sessions as soon as an account is deactivated', async () => {
    await User.updateOne({ _id: user.id }, { isActive: false });
    expect((await as(user).get('/incidents')).status).toBe(401);
  });

  it('clears the cookie on logout', async () => {
    const response = await as(user).post('/auth/logout');
    expect(response.headers['set-cookie'][0]).toMatch(new RegExp(`^${SESSION_COOKIE}=;`));
  });
});

describe('request protection', () => {
  it('rejects writes from a foreign origin', async () => {
    const response = await anonymous()
      .post('/auth/login', { email: 'eng@test.local', password: PASSWORD })
      .set('Origin', 'https://evil.example');
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('reports malformed JSON and unknown endpoints in the standard format', async () => {
    const malformed = await anonymous().post('/auth/login').type('json').send('{"email":');
    expect(malformed.body.error.code).toBe('INVALID_JSON');
    expect((await as(user).get('/nope')).body.error.code).toBe('NOT_FOUND');
  });

  it('reports a healthy database', async () => {
    expect((await anonymous().get('/health')).body.data).toMatchObject({ status: 'ok', database: 'connected' });
  });
});

describe('environment validation', () => {
  const base = { MONGODB_URI: 'mongodb://localhost/x', JWT_SECRET: 'a'.repeat(40) };

  it('requires a database URI and a long secret', () => {
    expect(() => parseEnv({})).toThrow(/MONGODB_URI is required[\s\S]*JWT_SECRET is required/);
    expect(() => parseEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/at least 32/);
  });

  it('refuses the example secret in production only', () => {
    const example = { ...base, JWT_SECRET: 'dev-only-secret-change-me-before-deploying-opsrelay' };
    expect(parseEnv(example).isProduction).toBe(false);
    expect(() => parseEnv({ ...example, NODE_ENV: 'production' })).toThrow(/placeholder/);
  });
});
