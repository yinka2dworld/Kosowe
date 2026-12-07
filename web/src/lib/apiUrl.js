// Shared by vite.config.js (build-time check) and src/lib/config.js (runtime).
// The API server mounts all routes under /api, so a bare origin such as
// "https://api.example.com" or "https://api.example.com/" is normalized to
// "https://api.example.com/api". Any other path must already be exactly /api.

export const API_URL_ERROR_MISSING = 'Set VITE_API_URL to the deployed HTTPS API URL ending in /api.';
export const API_URL_ERROR_INVALID = 'VITE_API_URL must be an HTTPS URL ending in /api.';

export function normalizeProductionApiUrl(value) {
  let apiUrl;
  try {
    apiUrl = new URL(String(value || '').trim());
  } catch {
    throw new Error(API_URL_ERROR_MISSING);
  }

  let pathname = apiUrl.pathname.replace(/\/+$/, '');
  if (pathname === '') pathname = '/api';

  if (
    apiUrl.protocol !== 'https:' ||
    !apiUrl.hostname ||
    pathname !== '/api' ||
    apiUrl.search ||
    apiUrl.hash ||
    apiUrl.username ||
    apiUrl.password
  ) {
    throw new Error(API_URL_ERROR_INVALID);
  }

  return `${apiUrl.origin}/api`;
}
