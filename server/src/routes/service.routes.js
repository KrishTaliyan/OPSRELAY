import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as controller from '../controllers/service.controller.js';
import { authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { createServiceBody, listServicesQuery, updateServiceBody } from '../validators/schemas.js';

export const serviceRoutes = Router();
const adminOnly = authorize(ROLES.ADMIN);
const params = idParams;

serviceRoutes.get('/', validate({ query: listServicesQuery }), controller.list);
serviceRoutes.get('/:id', validate({ params }), controller.get);
serviceRoutes.post('/', adminOnly, validate({ body: createServiceBody }), controller.create);
serviceRoutes.patch('/:id', adminOnly, validate({ params, body: updateServiceBody }), controller.update);
serviceRoutes.delete('/:id', adminOnly, validate({ params }), controller.retire);
