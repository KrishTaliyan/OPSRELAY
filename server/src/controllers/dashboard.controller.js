import * as dashboardService from '../services/dashboard.service.js';
import { sendData } from '../utils/http.js';

export const overview = async (req, res) =>
  sendData(res, await dashboardService.getOverview(req.valid.query, req.user));

export const activity = async (req, res) =>
  sendData(res, { items: await dashboardService.getActivity(req.valid.query) });
