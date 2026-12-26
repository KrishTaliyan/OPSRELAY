import { Router } from 'express';
import * as controller from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { createLoginLimiter } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { loginBody } from '../validators/schemas.js';

/** A factory, so each app instance gets its own rate-limit counters. */
export function createAuthRoutes() {
  const router = Router();
  router.post('/login', createLoginLimiter(), validate({ body: loginBody }), controller.login);
  router.post('/logout', controller.logout);
  router.get('/me', authenticate, controller.me);
  return router;
}
