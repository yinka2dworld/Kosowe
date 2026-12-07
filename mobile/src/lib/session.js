import { API_BASE_URL } from './config';
import { getItem, setItem, removeItem } from './storage';

const ACCESS_KEY = 'kosowe_access_token';
const REFRESH_KEY = 'kosowe_refresh_token';

let accessToken = null;
let refreshToken = null;
let refreshPromise = null;
let sessionListener = null;

export function setSessionListener(listener) {
  sessionListener = listener;
}

function notify(payload) {
  try {
    sessionListener?.(payload);
  } catch {
    // listener errors must not break refreshing
  }
}

export async function loadTokens() {
  const [access, refresh] = await Promise.all([getItem(ACCESS_KEY), getItem(REFRESH_KEY)]);
  accessToken = access || null;
  refreshToken = refresh || null;
  return { accessToken, refreshToken };
}

export async function saveTokens(nextAccessToken, nextRefreshToken) {
  accessToken = nextAccessToken || null;
  refreshToken = nextRefreshToken || null;
  await Promise.all([
    nextAccessToken ? setItem(ACCESS_KEY, nextAccessToken) : removeItem(ACCESS_KEY),
    nextRefreshToken ? setItem(REFRESH_KEY, nextRefreshToken) : removeItem(REFRESH_KEY),
  ]);
}

export async function clearTokens() {
  accessToken = null;
  refreshToken = null;
  await Promise.all([removeItem(ACCESS_KEY), removeItem(REFRESH_KEY)]);
}

export function getAccessToken() {
  return accessToken;
}

export function getRefreshToken() {
  return refreshToken;
}

/**
 * Rotates the refresh token once, even when several requests hit a 401 at the
 * same time. Returns the fresh user/school payload so auth state can update.
 */
export function refreshSession() {
  if (!refreshToken) return Promise.reject(new Error('Your session has expired.'));
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      throw new Error('Cannot reach the Kosowe server. Check your connection.');
    }

    let data = null;
    try {
      const text = await response.text();
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!response.ok || !data?.accessToken) {
      await clearTokens();
      notify(null);
      throw new Error(data?.message || 'Your session has expired. Please sign in again.');
    }

    await saveTokens(data.accessToken, data.refreshToken);
    notify(data);
    return data;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}
