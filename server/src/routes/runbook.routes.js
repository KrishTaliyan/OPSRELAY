import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as controller from '../controllers/runbook.controller.js';
import { authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { createRunbookBody, listRunbooksQuery, updateRunbookBody } from '../validators/schemas.js';

export const runbookRoutes = Router();
const adminOnly = authorize(ROLES.ADMIN);
const params = idParams;

runbookRoutes.get('/', validate({ query: listRunbooksQuery }), controller.list);
runbookRoutes.get('/:id', validate({ params }), controller.get);
runbookRoutes.post('/', adminOnly, validate({ body: createRunbookBody }), controller.create);
runbookRoutes.patch('/:id', adminOnly, validate({ params, body: updateRunbookBody }), controller.update);
