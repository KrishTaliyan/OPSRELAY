import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as controller from '../controllers/user.controller.js';
import { authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { createUserBody, listUsersQuery, updateUserBody } from '../validators/schemas.js';

export const userRoutes = Router();
const adminOnly = authorize(ROLES.ADMIN);
const params = idParams;

userRoutes.get('/', validate({ query: listUsersQuery }), controller.list);
userRoutes.get('/:id', validate({ params }), controller.get);
userRoutes.post('/', adminOnly, validate({ body: createUserBody }), controller.create);
userRoutes.patch('/:id', adminOnly, validate({ params, body: updateUserBody }), controller.update);
