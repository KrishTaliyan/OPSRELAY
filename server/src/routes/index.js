import { Router } from 'express';
import { OPERATOR_ROLES } from '../config/constants.js';
import { health } from '../controllers/health.controller.js';
import * as insightsController from '../controllers/insights.controller.js';
import * as postmortemController from '../controllers/postmortem.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { insightsQuery, searchQuery, updatePostmortemBody } from '../validators/schemas.js';
import { createAuthRoutes } from './auth.routes.js';
import { dashboardRoutes } from './dashboard.routes.js';
import { handoffRoutes } from './handoff.routes.js';
import { incidentRoutes } from './incident.routes.js';
import { runbookRoutes } from './runbook.routes.js';
import { serviceRoutes } from './service.routes.js';
import { userRoutes } from './user.routes.js';

export function createApiRouter() {
  const router = Router();

  router.get('/health', health);
  router.use(requireDatabase);
  router.use('/auth', createAuthRoutes());

  // Every route registered after this line requires a signed-in, active user.
  router.use(authenticate);
  router.use('/dashboard', dashboardRoutes);
  router.get('/insights', validate({ query: insightsQuery }), insightsController.insights);
  router.get('/search', validate({ query: searchQuery }), insightsController.search);
  router.use('/incidents', incidentRoutes);
  router.use('/handoffs', handoffRoutes);
  router.use('/services', serviceRoutes);
  router.use('/runbooks', runbookRoutes);
  router.use('/users', userRoutes);
  router.patch(
    '/postmortems/:id',
    authorize(...OPERATOR_ROLES),
    validate({ params: idParams, body: updatePostmortemBody }),
    postmortemController.update,
  );
  return router;
}
