import axios from 'axios';
import { clearSession, getAccessToken, getRefreshToken, saveTokens } from './session.js';
import { API_BASE_URL } from './config.js';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      original &&
      !original._retry &&
      !String(original.url || '').includes('/auth/login') &&
      !String(original.url || '').includes('/auth/google') &&
      !String(original.url || '').includes('/auth/refresh')
    ) {
      original._retry = true;
      const refreshToken = getRefreshToken();

      if (!refreshToken) {
        clearSession();
        if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
        return Promise.reject(error);
      }

      try {
        refreshPromise =
          refreshPromise ||
          axios
            .post(`${API_BASE_URL}/auth/refresh`, { refreshToken })
            .then(({ data }) => {
              saveTokens(data);
              return data.accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });

        const accessToken = await refreshPromise;
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch (refreshError) {
        clearSession();
        if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
        return Promise.reject(refreshError);
      }
    }

    if (status === 402) {
      window.dispatchEvent(
        new CustomEvent('kosowe:subscription-required', { detail: error.response.data })
      );
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ERR_NETWORK') {
    return 'Cannot reach the Kosowe server. Check that the API is running.';
  }
  return error?.message || 'Something went wrong. Please try again.';
}

export function getFieldErrors(error) {
  const fields = error?.response?.data?.errors;
  if (!Array.isArray(fields)) return {};
  return fields.reduce((acc, item) => {
    if (item?.field) acc[item.field] = item.message;
    return acc;
  }, {});
}

export default api;
