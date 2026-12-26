import { User } from '../models/User.js';
import { SESSION_COOKIE, verifySessionToken } from '../utils/session.js';
import { forbidden, unauthorized } from '../utils/errors.js';

/**
 * Identifies the user from the session cookie. The account is re-read on every request, so
 * deactivation, role changes and password changes apply immediately instead of when the token expires.
 */
export async function authenticate(req, _res, next) {
  const session = verifySessionToken(req.cookies?.[SESSION_COOKIE]);
  if (!session) throw unauthorized();

  const user = await User.findById(session.userId).lean();
  if (!user) throw unauthorized();
  if (!user.isActive) {
    throw unauthorized('This account has been deactivated.', 'ACCOUNT_INACTIVE');
  }
  if (session.sessionVersion !== (user.sessionVersion ?? 0)) throw unauthorized();

  req.user = { id: String(user._id), name: user.name, email: user.email, role: user.role };
  next();
}

export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
