import * as continuityService from '../services/handoff.continuity.js';
import * as handoffService from '../services/handoff.service.js';
import { sendData } from '../utils/http.js';

export const list = async (req, res) =>
  sendData(res, await handoffService.listHandoffs(req.valid.query, req.user));

export const get = async (req, res) =>
  sendData(res, await handoffService.getHandoff(req.valid.params.id, req.user));

export const suggestIncidents = async (req, res) =>
  sendData(res, { items: await continuityService.suggestIncidents(req.valid.query) });

export const checkContinuity = async (req, res) =>
  sendData(res, await continuityService.assessContinuity(req.valid.body));

export const create = async (req, res) =>
  sendData(res, await handoffService.createHandoff(req.valid.body, req.user), 201);

export const update = async (req, res) =>
  sendData(res, await handoffService.updateHandoff(req.valid.params.id, req.valid.body, req.user));

export async function remove(req, res) {
  await handoffService.deleteHandoff(req.valid.params.id, req.user);
  sendData(res, { deleted: true });
}

export const publish = async (req, res) =>
  sendData(res, await handoffService.publishHandoff(req.valid.params.id, req.user));

export const acknowledge = async (req, res) =>
  sendData(res, await handoffService.acknowledgeHandoff(req.valid.params.id, req.valid.body, req.user));

export const complete = async (req, res) =>
  sendData(res, await handoffService.completeHandoff(req.valid.params.id, req.valid.body, req.user));

export async function updateActionItem(req, res) {
  const { id, actionItemId } = req.valid.params;
  sendData(res, await handoffService.updateActionItem(id, actionItemId, req.valid.body, req.user));
}
