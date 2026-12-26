import * as insightsService from '../services/insights.service.js';
import * as searchService from '../services/search.service.js';
import { sendData } from '../utils/http.js';

export const insights = async (req, res) =>
  sendData(res, await insightsService.getInsights(req.valid.query));

export const search = async (req, res) =>
  sendData(res, await searchService.searchEverything(req.valid.query, req.user));
