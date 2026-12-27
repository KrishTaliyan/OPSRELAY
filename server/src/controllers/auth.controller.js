import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import * as userService from '../services/user.service.js';
import { sendData } from '../utils/http.js';
import { clearSessionCookie, setSessionCookie } from '../utils/session.js';

export async function login(req, res) {
  const { user, sessionVersion } = await authService.login(req.valid.body);
  setSessionCookie(res, user.id, sessionVersion);
  sendData(res, { user });
}

/** What the sign-in page can offer. */
export const options = async (_req, res) =>
  sendData(res, { canSignUp: env.ALLOW_SIGNUP, demoAccounts: await authService.listDemoAccounts() });

export async function signUp(req, res) {
  const user = await userService.signUp(req.valid.body);
  setSessionCookie(res, user.id, 0);
  sendData(res, { user }, 201);
}

export function logout(_req, res) {
  clearSessionCookie(res);
  sendData(res, { signedOut: true });
}

export async function changePassword(req, res) {
  const sessionVersion = await authService.changePassword(req.user.id, req.valid.body);
  setSessionCookie(res, req.user.id, sessionVersion);
  sendData(res, { changed: true });
}

export const me = (req, res) => sendData(res, { user: req.user });
