import * as postmortemService from '../services/postmortem.service.js';
import { sendData } from '../utils/http.js';

export const getForIncident = async (req, res) =>
  sendData(res, await postmortemService.getPostmortemForIncident(req.valid.params.id, req.user));

export const create = async (req, res) =>
  sendData(res, await postmortemService.createPostmortem(req.valid.params.id, req.valid.body, req.user), 201);

export const update = async (req, res) =>
  sendData(res, await postmortemService.updatePostmortem(req.valid.params.id, req.valid.body, req.user));
