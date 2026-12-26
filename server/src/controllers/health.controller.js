import { checkDatabase } from '../config/database.js';
import { sendData } from '../utils/http.js';

export async function health(_req, res) {
  if (await checkDatabase()) {
    return sendData(res, {
      status: 'ok',
      application: 'up',
      database: 'connected',
      uptimeSeconds: Math.round(process.uptime()),
    });
  }
  return res.status(503).json({
    success: false,
    error: {
      code: 'DATABASE_UNAVAILABLE',
      message: 'The application is running but cannot reach MongoDB.',
      details: { application: 'up', database: 'disconnected' },
    },
  });
}
