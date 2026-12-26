import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { presentUser } from '../utils/present.js';
import { forbidden, unauthorized } from '../utils/errors.js';

const BCRYPT_ROUNDS = 12;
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
  return presentUser(user);
}
