import bcrypt from 'bcryptjs';
import { DEMO_EMAILS, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { logger } from '../utils/logger.js';
import { presentUser } from '../utils/present.js';
import { badRequest, conflict, forbidden, unauthorized } from '../utils/errors.js';

// Tests hash many passwords and protect nothing, so they use the cheapest setting.
const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;
// Compared against when the email is unknown, so both failures take about the same time
// and response timing does not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('no-account-uses-this-password', BCRYPT_ROUNDS);

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash').lean();
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !matches) {
    throw unauthorized('Email or password is incorrect.', 'INVALID_CREDENTIALS');
  }
  // Only revealed to someone who already proved they know the password.
  if (!user.isActive) {
    throw forbidden('This account has been deactivated. Contact an administrator.', 'ACCOUNT_INACTIVE');
  }
  return { user: presentUser(user), sessionVersion: user.sessionVersion ?? 0 };
}

/** Sign-in details that visitors may see. Empty unless DEMO_PASSWORD is set. */
export async function listDemoAccounts() {
  if (!env.DEMO_PASSWORD) return [];
  const users = await User.find({ email: { $in: DEMO_EMAILS }, role: { $ne: ROLES.ADMIN }, isActive: true })
    .sort({ role: -1 })
    .lean();
  return users.map(({ email, role }) => ({ email, role, password: env.DEMO_PASSWORD }));
}

/**
 * Changes the user's own password and ends every existing session. Returns the new session
 * version, so the caller can keep the current device signed in.
 */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const { email, passwordHash } = await User.findById(userId).select('+passwordHash').lean();
  // Otherwise one visitor could lock out all the others.
  if (env.DEMO_PASSWORD && DEMO_EMAILS.includes(email)) {
    throw forbidden('The password of a demo account cannot be changed.', 'DEMO_ACCOUNT');
  }
  if (!(await bcrypt.compare(currentPassword, passwordHash))) {
    throw badRequest('INVALID_CREDENTIALS', 'Your current password is incorrect.', [
      { path: 'currentPassword', message: 'This is not your current password.' },
    ]);
  }
  // Matching the old hash means that only one of two simultaneous changes can succeed.
  const user = await User.findOneAndUpdate(
    { _id: userId, passwordHash },
    { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { sessionVersion: 1 } },
    { returnDocument: 'after' },
  ).lean();
  if (!user) throw conflict('EDIT_CONFLICT', 'Your password was just changed. Sign in again.');
  logger.info('Password changed', { userId });
  return user.sessionVersion;
}
