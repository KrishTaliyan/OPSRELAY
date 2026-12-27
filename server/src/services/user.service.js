import { OPERATOR_ROLES, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { Incident } from '../models/Incident.js';
import { User } from '../models/User.js';
import { conflict, forbidden, invalidReference, notFound } from '../utils/errors.js';
import { toSearchRegex } from '../utils/http.js';
import { logger } from '../utils/logger.js';
import { presentUser } from '../utils/present.js';
import { hashPassword } from './auth.service.js';

async function countActiveIncidents(userIds) {
  const rows = await Incident.aggregate([
    { $match: { assigneeId: { $in: userIds }, status: { $ne: 'RESOLVED' } } },
    { $group: { _id: '$assigneeId', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

function presentMember(user, activeIncidents, viewer) {
  const member = { ...presentUser(user), activeIncidentCount: activeIncidents.get(String(user._id)) ?? 0 };
  // Viewers may see who is on the team, but not contact details.
  if (viewer.role === ROLES.VIEWER) delete member.email;
  return member;
}

export async function listUsers({ role, isActive, search }, viewer) {
  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive;
  if (search) {
    const pattern = toSearchRegex(search);
    filter.$or = [{ name: pattern }, ...(viewer.role === ROLES.VIEWER ? [] : [{ email: pattern }])];
  }
  const users = await User.find(filter).sort({ isActive: -1, name: 1 }).lean();
  const counts = await countActiveIncidents(users.map((user) => user._id));
  return users.map((user) => presentMember(user, counts, viewer));
}

export async function getUser(id, viewer) {
  const user = await User.findById(id).lean();
  if (!user) throw notFound('Team member');
  return presentMember(user, await countActiveIncidents([user._id]), viewer);
}

export async function createUser({ name, email, password, role }) {
  const user = await User.create({ name, email, role, passwordHash: await hashPassword(password) });
  return presentUser(user);
}

/** Creates an account for a visitor. Always a viewer: only an administrator can give someone more. */
export async function signUp({ name, email, password }) {
  if (!env.ALLOW_SIGNUP) {
    throw forbidden('Sign-up is switched off. Ask an administrator for an account.', 'SIGNUP_DISABLED');
  }
  return createUser({ name, email, password, role: ROLES.VIEWER });
}

export async function updateUser(id, changes, actor) {
  // Administrators cannot demote or deactivate themselves. The person making a change is always
  // an active administrator, so this also prevents removing the last one.
  if (id === actor.id && (changes.isActive === false || (changes.role && changes.role !== actor.role))) {
    throw conflict('SELF_LOCKOUT', 'You cannot change your own role or deactivate your own account.');
  }
  const user = await User.findByIdAndUpdate(
    id,
    // Without the new session version, old sessions would work again after a reactivation.
    { $set: changes, ...(changes.isActive === false && { $inc: { sessionVersion: 1 } }) },
    { returnDocument: 'after', runValidators: true },
  ).lean();
  if (!user) throw notFound('Team member');
  return presentUser(user);
}

/** Sets a new password for someone else and signs them out everywhere. */
export async function resetPassword(id, { password }, actor) {
  if (id === actor.id) {
    throw conflict('USE_CHANGE_PASSWORD', 'Change your own password from the account menu.');
  }
  const user = await User.findByIdAndUpdate(
    id,
    { $set: { passwordHash: await hashPassword(password) }, $inc: { sessionVersion: 1 } },
    { returnDocument: 'after' },
  ).lean();
  if (!user) throw notFound('Team member');
  logger.info('Password reset by an administrator', { userId: id, actorId: actor.id });
  return presentUser(user);
}

/** Ensures every id is an active engineer or administrator. `path` names the form field at fault. */
export async function assertActiveOperators(ids, path, label) {
  const unique = [...new Set(ids.map(String))];
  if (unique.length === 0) return;
  const found = await User.countDocuments({
    _id: { $in: unique },
    isActive: true,
    role: { $in: OPERATOR_ROLES },
  });
  if (found !== unique.length) {
    throw invalidReference(path, `${label} must be an active engineer or administrator.`);
  }
}
