import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const SESSION_COOKIE = 'opsrelay_session';

const ISSUER = 'opsrelay';
const SESSION_SECONDS = Math.round(env.SESSION_HOURS * 3600);

export const cookieOptions = Object.freeze({
  httpOnly: true,
  secure: env.isProduction,
  // The app and API share an origin, so the cookie never needs to accompany a cross-site request.
  sameSite: 'strict',
  path: '/',
});

export const signSessionToken = (userId) =>
  jwt.sign({}, env.JWT_SECRET, {
    subject: String(userId),
    issuer: ISSUER,
    expiresIn: SESSION_SECONDS,
    algorithm: 'HS256',
  });

/** Returns the user id, or null when the token is missing, expired or tampered with. */
export function verifySessionToken(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: ISSUER }).sub ?? null;
  } catch {
    return null;
  }
}

export const setSessionCookie = (res, userId) =>
  res.cookie(SESSION_COOKIE, signSessionToken(userId), { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });

export const clearSessionCookie = (res) => res.clearCookie(SESSION_COOKIE, cookieOptions);
