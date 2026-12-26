import * as runbookService from '../services/runbook.service.js';
import { sendData } from '../utils/http.js';

export const list = async (req, res) => sendData(res, await runbookService.listRunbooks(req.valid.query));

export const get = async (req, res) => sendData(res, await runbookService.getRunbook(req.valid.params.id));

export const create = async (req, res) =>
  sendData(res, await runbookService.createRunbook(req.valid.body, req.user), 201);

export const update = async (req, res) =>
  sendData(res, await runbookService.updateRunbook(req.valid.params.id, req.valid.body));
