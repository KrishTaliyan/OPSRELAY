import * as insightsService from '../services/insights.service.js';
import { sendData } from '../utils/http.js';

export const insights = async (req, res) =>
  sendData(res, await insightsService.getInsights(req.valid.query));
