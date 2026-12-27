import { Router } from 'express';
import { OPERATOR_ROLES } from '../config/constants.js';
import * as controller from '../controllers/incident.controller.js';
import * as postmortemController from '../controllers/postmortem.controller.js';
import { authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import {
  changeStatusBody,
  createCommentBody,
  createIncidentBody,
  createPostmortemBody,
  exportIncidentsQuery,
  listIncidentsQuery,
  pageQuery,
  updateIncidentBody,
} from '../validators/schemas.js';

export const incidentRoutes = Router();
const operators = authorize(...OPERATOR_ROLES);
const params = idParams;

incidentRoutes.get('/', validate({ query: listIncidentsQuery }), controller.list);
incidentRoutes.post('/', operators, validate({ body: createIncidentBody }), controller.create);
// Before /:id, which would otherwise read "export" as an id.
incidentRoutes.get('/export', validate({ query: exportIncidentsQuery }), controller.exportCsv);
incidentRoutes.get('/:id', validate({ params }), controller.get);
incidentRoutes.patch('/:id', operators, validate({ params, body: updateIncidentBody }), controller.update);
incidentRoutes.patch(
  '/:id/status',
  operators,
  validate({ params, body: changeStatusBody }),
  controller.changeStatus,
);

incidentRoutes.get('/:id/similar', validate({ params }), controller.listSimilar);
incidentRoutes.get('/:id/comments', validate({ params, query: pageQuery }), controller.listComments);
incidentRoutes.post(
  '/:id/comments',
  operators,
  validate({ params, body: createCommentBody }),
  controller.addComment,
);
incidentRoutes.get('/:id/activities', validate({ params, query: pageQuery }), controller.listActivities);

incidentRoutes.get('/:id/postmortem', validate({ params }), postmortemController.getForIncident);
incidentRoutes.post(
  '/:id/postmortem',
  operators,
  validate({ params, body: createPostmortemBody }),
  postmortemController.create,
);
