/** An error whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code, message, details) => new AppError(400, code, message, details);
export const unauthorized = (message = 'Please sign in to continue.', code = 'UNAUTHENTICATED') =>
  new AppError(401, code, message);
export const forbidden = (message = 'You do not have permission to do that.', code = 'FORBIDDEN') =>
  new AppError(403, code, message);
export const notFound = (resource) => new AppError(404, 'NOT_FOUND', `${resource} not found.`);
export const conflict = (code, message, details) => new AppError(409, code, message, details);
export const invalidReference = (path, message) =>
  badRequest('INVALID_REFERENCE', message, [{ path, message }]);
