import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { ROOT_DIR, env } from './config/env.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import { checkOrigin, corsPolicy } from './middleware/security.js';
import { createApiRouter } from './routes/index.js';

const CLIENT_DIST = path.join(ROOT_DIR, 'client', 'dist');

/** Serves the built React app from the same origin as the API, when a build exists. */
function serveClient(app, directory) {
  const indexFile = path.join(directory, 'index.html');
  if (!fs.existsSync(indexFile)) return;

  // Vite puts a content hash in asset file names, so they can be cached forever.
  app.use('/assets', express.static(path.join(directory, 'assets'), { immutable: true, maxAge: '1y' }));
  // A file from an older build must be a clear 404. Answering with the app shell would make the
  // browser try to run HTML as JavaScript.
  app.use('/assets', (_req, res) => res.sendStatus(404));
  app.use(express.static(directory, { index: false }));
  // Any other page URL returns the app shell, and React Router takes over from there.
  app.get('/{*path}', (_req, res) => res.sendFile(indexFile, { headers: { 'Cache-Control': 'no-cache' } }));
}

export function createApp({ clientDirectory = CLIENT_DIST } = {}) {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use(compression());
  if (env.NODE_ENV !== 'test') app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  app.use(
    '/api/v1',
    corsPolicy,
    checkOrigin,
    express.json({ limit: '200kb' }),
    cookieParser(),
    createApiRouter(),
  );
  app.use('/api', apiNotFound);

  serveClient(app, clientDirectory);
  app.use(errorHandler);
  return app;
}
