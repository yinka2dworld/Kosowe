const ACCESS_KEY = 'kosowe.accessToken';
const REFRESH_KEY = 'kosowe.refreshToken';
const SESSION_KEY = 'kosowe.session';

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY) || '';
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY) || '';
}

export function saveTokens({ accessToken, refreshToken }) {
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function saveSession(data) {
  if (data.accessToken) localStorage.setItem(ACCESS_KEY, data.accessToken);
  if (data.refreshToken) localStorage.setItem(REFRESH_KEY, data.refreshToken);

  const existing = getStoredSession();
  const next = {
    user: data.user ?? existing?.user ?? null,
    school: data.school ?? existing?.school ?? null,
    current: data.current ?? existing?.current ?? null,
    staff: data.staff ?? existing?.staff ?? null,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  return next;
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      user: parsed?.user || null,
      school: parsed?.school || null,
      current: parsed?.current || null,
      staff: parsed?.staff || null,
      accessToken: getAccessToken(),
      refreshToken: getRefreshToken(),
    };
  } catch {
    return {
      user: null,
      school: null,
      current: null,
      staff: null,
      accessToken: getAccessToken(),
      refreshToken: getRefreshToken(),
    };
  }
}

export function clearSession() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(SESSION_KEY);
}
