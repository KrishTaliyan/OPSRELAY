import * as serviceService from '../services/service.service.js';
import { sendData } from '../utils/http.js';

export const list = async (req, res) =>
  sendData(res, { items: await serviceService.listServices(req.valid.query) });

export const get = async (req, res) => sendData(res, await serviceService.getService(req.valid.params.id));

export const create = async (req, res) =>
  sendData(res, await serviceService.createService(req.valid.body), 201);

export const update = async (req, res) =>
  sendData(res, await serviceService.updateService(req.valid.params.id, req.valid.body));

export const retire = async (req, res) =>
  sendData(res, await serviceService.retireService(req.valid.params.id));
