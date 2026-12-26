import * as userService from '../services/user.service.js';
import { sendData } from '../utils/http.js';

export const list = async (req, res) =>
  sendData(res, { items: await userService.listUsers(req.valid.query, req.user) });

export const get = async (req, res) =>
  sendData(res, await userService.getUser(req.valid.params.id, req.user));

export const create = async (req, res) =>
  sendData(res, await userService.createUser(req.valid.body), 201);

export const update = async (req, res) =>
  sendData(res, await userService.updateUser(req.valid.params.id, req.valid.body, req.user));

export const resetPassword = async (req, res) =>
  sendData(res, await userService.resetPassword(req.valid.params.id, req.valid.body, req.user));
