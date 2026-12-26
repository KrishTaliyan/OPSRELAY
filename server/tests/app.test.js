import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { anonymous, as, createUser, useDatabase } from './support/harness.js';

useDatabase();

describe('malformed requests', () => {
  it('answers a broken URL with 400 instead of 500', async () => {
    const user = await createUser();
    const response = await as(user).get('/incidents/%E0%A4%A');
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, error: { code: 'BAD_REQUEST' } });
  });

  it('answers an unsupported body encoding with 415 instead of 500', async () => {
    const response = await anonymous()
      .post('/auth/login')
      .set('Content-Encoding', 'made-up')
      .type('json')
      .send('{}');
    expect(response.status).toBe(415);
    expect(response.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('the built client', () => {
  let directory;
  let app;

  beforeAll(async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'opsrelay-client-'));
    await fs.mkdir(path.join(directory, 'assets'));
    await fs.writeFile(path.join(directory, 'index.html'), '<title>OpsRelay</title>');
    await fs.writeFile(path.join(directory, 'assets', 'index-abc.js'), 'export const a = 1;\n'.repeat(500));
    app = createApp({ clientDirectory: directory });
  });
  afterAll(() => fs.rm(directory, { recursive: true, force: true }));

  it('returns the app shell for page addresses, without caching it', async () => {
    const response = await request(app).get('/incidents/123');
    expect(response.status).toBe(200);
    expect(response.text).toContain('OpsRelay');
    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it('caches hashed assets', async () => {
    const response = await request(app).get('/assets/index-abc.js');
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it('compresses text responses', async () => {
    const response = await request(app).get('/assets/index-abc.js').set('Accept-Encoding', 'gzip');
    expect(response.headers['content-encoding']).toBe('gzip');
  });

  it('answers 404 for an asset from an older build, not the app shell', async () => {
    const response = await request(app).get('/assets/index-old.js');
    expect(response.status).toBe(404);
    expect(response.text).not.toContain('OpsRelay');
  });
});
