import { DeviceEventEmitter } from 'react-native';
import { API_BASE_URL } from './config';
import { getAccessToken, getRefreshToken, refreshSession } from './session';

const REQUEST_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function parseBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body, auth = true, retry = true, headers = {} } = options;

  const finalHeaders = { Accept: 'application/json', ...headers };
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';

  if (auth) {
    const token = getAccessToken();
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  let data;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    data = await parseBody(response);
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError(
        'The Kosowe server did not respond within 30 seconds. Check that your phone can reach the API and try again.',
        0
      );
    }
    throw new ApiError(
      'Cannot reach the Kosowe server. Check your internet connection and that the API is running.',
      0
    );
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 401 && auth && retry && getRefreshToken()) {
    try {
      await refreshSession();
    } catch {
      throw new ApiError('Your session has expired. Please sign in again.', 401);
    }
    return request(path, { ...options, retry: false });
  }

  if (!response.ok) {
    if (response.status === 402 && data?.code === 'SUBSCRIPTION_REQUIRED') {
      DeviceEventEmitter.emit('kosowe:subscription-required', data);
    }
    const message =
      (typeof data === 'object' && data?.message) ||
      (typeof data === 'string' && data) ||
      `Request failed (${response.status}).`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
};

export function getErrorMessage(error) {
  if (!error) return 'Something went wrong. Please try again.';
  if (typeof error === 'string') return error;
  return error.message || 'Something went wrong. Please try again.';
}
