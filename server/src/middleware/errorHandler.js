import mongoose from 'mongoose';
import { AppError, notFound } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const DUPLICATE_MESSAGES = {
  email: 'An account with this email already exists.',
  slug: 'A service with this slug already exists.',
  incidentId: 'This incident already has a postmortem.',
};

const DATABASE_DOWN_ERRORS = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoServerSelectionError',
  'MongooseServerSelectionError',
  'MongoNotConnectedError',
  'MongoTopologyClosedError',
]);

/** Translates library errors into safe AppErrors. Returns null for anything unexpected. */
function toAppError(error) {
  if (error instanceof AppError) return error;
  if (error.type === 'entity.parse.failed') {
    return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (error.type === 'entity.too.large') {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request is too large.');
  }
  // Express and its body parser mark other bad requests, such as a broken URL, with a 4xx status.
  if (error.status >= 400 && error.status < 500) {
    return new AppError(error.status, 'BAD_REQUEST', 'The request could not be understood.');
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern ?? {})[0];
    return new AppError(
      409,
      'DUPLICATE',
      DUPLICATE_MESSAGES[field] ?? 'A record with these details already exists.',
      field ? [{ path: field, message: 'Already in use.' }] : undefined,
    );
  }
  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map(({ path, message }) => ({ path, message }));
    return new AppError(400, 'VALIDATION_ERROR', 'Please check your input.', details);
  }
  if (error instanceof mongoose.Error.CastError) {
    return new AppError(400, 'INVALID_ID', 'That identifier is not valid.');
  }
  if (DATABASE_DOWN_ERRORS.has(error.name)) {
    return new AppError(503, 'DATABASE_UNAVAILABLE', 'OpsRelay cannot reach its database right now.');
  }
  return null;
}

export const apiNotFound = (_req, _res, next) => next(notFound('Endpoint'));

// Express identifies error middleware by its four parameters.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const known = toAppError(error);
  if (!known || known.status >= 500) {
    // Details stay in the server log. The client only ever sees the generic message below.
    logger.error('Request failed', { method: req.method, path: req.path, reason: error.stack });
  }
  const { status, code, message, details } =
    known ?? new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
  return res.status(status).json({ success: false, error: { code, message, ...(details && { details }) } });
}
