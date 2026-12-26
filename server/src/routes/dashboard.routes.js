import { Router } from 'express';
import * as controller from '../controllers/dashboard.controller.js';
import { validate } from '../middleware/validate.js';
import { activityQuery, dashboardQuery } from '../validators/schemas.js';

export const dashboardRoutes = Router();

dashboardRoutes.get('/overview', validate({ query: dashboardQuery }), controller.overview);
dashboardRoutes.get('/activity', validate({ query: activityQuery }), controller.activity);
