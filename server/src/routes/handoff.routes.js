import { Router } from 'express';
import { OPERATOR_ROLES } from '../config/constants.js';
import * as controller from '../controllers/handoff.controller.js';
import { authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import {
  acknowledgeHandoffBody,
  completeHandoffBody,
  createHandoffBody,
  handoffActionParams,
  listHandoffsQuery,
  updateHandoffActionBody,
  updateHandoffBody,
} from '../validators/schemas.js';

export const handoffRoutes = Router();
const params = idParams;

handoffRoutes.get('/', validate({ query: listHandoffsQuery }), controller.list);
handoffRoutes.get('/:id', validate({ params }), controller.get);

// Everything below changes data. Per-handoff rules (author, incoming engineer) live in handoff.policy.js.
handoffRoutes.use(authorize(...OPERATOR_ROLES));

handoffRoutes.post('/', validate({ body: createHandoffBody }), controller.create);
handoffRoutes.patch('/:id', validate({ params, body: updateHandoffBody }), controller.update);
handoffRoutes.delete('/:id', validate({ params }), controller.remove);
handoffRoutes.post('/:id/publish', validate({ params }), controller.publish);
handoffRoutes.post(
  '/:id/acknowledge',
  validate({ params, body: acknowledgeHandoffBody }),
  controller.acknowledge,
);
handoffRoutes.post('/:id/complete', validate({ params, body: completeHandoffBody }), controller.complete);
handoffRoutes.patch(
  '/:id/action-items/:actionItemId',
  validate({ params: handoffActionParams, body: updateHandoffActionBody }),
  controller.updateActionItem,
);
