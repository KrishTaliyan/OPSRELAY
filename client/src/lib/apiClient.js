import axios from 'axios';
import { syncServerClock } from './serverClock.js';

/** Every failed request rejects with this shape, whether the API answered or not. */
export class ApiError extends Error {
  constructor({ status = 0, code, message, details = [] }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const sessionListeners = new Set();
export function onSessionLost(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

function toApiError(error) {
  const body = error.response?.data?.error;
  if (body?.code) {
    return new ApiError({
      ...body,
      status: error.response.status,
      details: Array.isArray(body.details) ? body.details : [],
    });
  }
  if (error.response) {
    return new ApiError({
      status: error.response.status,
      code: 'UNEXPECTED_RESPONSE',
      message: 'The server could not handle the request. Please try again.',
    });
  }
  return new ApiError({
    code: 'NETWORK_ERROR',
    message: 'Cannot reach OpsRelay. Check your connection and try again.',
  });
}

// The session travels in an HttpOnly cookie, so no token is ever visible to this code.
const http = axios.create({ baseURL: '/api/v1', timeout: 20_000 });

/** Sends a request and returns the `data` part of the response envelope. */
export async function request(method, url, { params, body } = {}) {
  try {
    const response = await http.request({ method, url, params, data: body });
    syncServerClock(response.headers?.date);
    return response.data.data;
  } catch (cause) {
    const error = toApiError(cause);
    const isAuthEndpoint = url.startsWith('/auth/');
    if (error.status === 401 && !isAuthEndpoint) {
      const message =
        error.code === 'ACCOUNT_INACTIVE' ? error.message : 'Your session has ended. Please sign in again.';
      sessionListeners.forEach((listener) => listener(message));
    }
    throw error;
  }
}

export const api = {
  get: (url, params) => request('get', url, { params }),
  post: (url, body = {}) => request('post', url, { body }),
  patch: (url, body) => request('patch', url, { body }),
  delete: (url) => request('delete', url),
};
