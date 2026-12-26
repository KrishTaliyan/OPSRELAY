import * as authService from '../services/auth.service.js';
import { sendData } from '../utils/http.js';
import { clearSessionCookie, setSessionCookie } from '../utils/session.js';

export async function login(req, res) {
  const user = await authService.login(req.valid.body);
  setSessionCookie(res, user.id);
  sendData(res, { user });
}

export function logout(_req, res) {
  clearSessionCookie(res);
  sendData(res, { signedOut: true });
}

export const me = (req, res) => sendData(res, { user: req.user });
