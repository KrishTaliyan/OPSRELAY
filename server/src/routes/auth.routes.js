import { Router } from 'express';
import * as controller from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { createPasswordLimiter, createSignUpLimiter } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { changePasswordBody, loginBody, signUpBody } from '../validators/schemas.js';

/** A factory, so each app instance gets its own rate-limit counters. */
export function createAuthRoutes() {
  const router = Router();
  router.post('/login', createPasswordLimiter(), validate({ body: loginBody }), controller.login);
  router.get('/options', controller.options);
  router.post('/signup', createSignUpLimiter(), validate({ body: signUpBody }), controller.signUp);
  router.post('/logout', controller.logout);
  router.get('/me', authenticate, controller.me);
  // Limited like a sign-in, so an unattended session cannot be used to guess the password.
  router.post(
    '/password',
    authenticate,
    createPasswordLimiter(),
    validate({ body: changePasswordBody }),
    controller.changePassword,
  );
  return router;
}
