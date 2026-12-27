import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { isDatabaseReady } from '../config/database.js';
import { AppError, forbidden } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Browsers always send Origin on cross-origin writes. Reject any that is not ours or allowlisted. */
export function checkOrigin(req, _res, next) {
  const origin = req.get('origin');
  if (!origin || SAFE_METHODS.has(req.method)) return next();

  const ownOrigin = `${req.protocol}://${req.get('host')}`;
  if (origin === ownOrigin || env.ALLOWED_ORIGINS.includes(origin)) return next();
  throw forbidden('This request came from an origin that is not allowed.', 'ORIGIN_NOT_ALLOWED');
}

/** CORS stays off unless ALLOWED_ORIGINS is configured, because the default setup is single-origin. */
export const corsPolicy = env.ALLOWED_ORIGINS.length
  ? cors({ origin: env.ALLOWED_ORIGINS, credentials: true })
  : (_req, _res, next) => next();

/** Counts failed attempts only, so a correct password never uses up the allowance. */
export const createPasswordLimiter = (limit = env.LOGIN_RATE_LIMIT_MAX) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts. Try again in 15 minutes.'),
      ),
  });

/** Counts every attempt, so one visitor cannot fill the team with accounts. */
export const createSignUpLimiter = () =>
  rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many new accounts. Try again in an hour.')),
  });

export function requireDatabase(_req, _res, next) {
  if (isDatabaseReady()) return next();
  throw new AppError(
    503,
    'DATABASE_UNAVAILABLE',
    'OpsRelay cannot reach its database right now. Please try again shortly.',
  );
}
