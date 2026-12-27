import * as incidentService from '../services/incident.service.js';
import { listSimilarIncidents } from '../services/similar.service.js';
import { sendData } from '../utils/http.js';

export const list = async (req, res) =>
  sendData(res, await incidentService.listIncidents(req.valid.query));

export async function exportCsv(req, res) {
  // Built before the headers are set, so a refusal is still answered as JSON.
  const csv = await incidentService.exportIncidents(req.valid.query);
  res.attachment('incidents.csv').send(csv);
}

export const get = async (req, res) =>
  sendData(res, await incidentService.getIncident(req.valid.params.id, req.user));

export const create = async (req, res) =>
  sendData(res, await incidentService.createIncident(req.valid.body, req.user), 201);

export const update = async (req, res) =>
  sendData(res, await incidentService.updateIncident(req.valid.params.id, req.valid.body, req.user));

export const changeStatus = async (req, res) =>
  sendData(res, await incidentService.changeIncidentStatus(req.valid.params.id, req.valid.body, req.user));

export const listSimilar = async (req, res) =>
  sendData(res, { items: await listSimilarIncidents(req.valid.params.id) });

export const listComments = async (req, res) =>
  sendData(res, await incidentService.listComments(req.valid.params.id, req.valid.query));

export const addComment = async (req, res) =>
  sendData(res, await incidentService.addComment(req.valid.params.id, req.valid.body, req.user), 201);

export const listActivities = async (req, res) =>
  sendData(res, await incidentService.listActivities(req.valid.params.id, req.valid.query));
