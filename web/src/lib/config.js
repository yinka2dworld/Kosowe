const configuredApiUrl = String(import.meta.env.VITE_API_URL || '').trim();

if (import.meta.env.PROD) {
  let apiUrl;
  try {
    apiUrl = new URL(configuredApiUrl);
  } catch {
    throw new Error('Set VITE_API_URL to the deployed HTTPS API URL ending in /api.');
  }
  if (
    apiUrl.protocol !== 'https:' ||
    apiUrl.pathname.replace(/\/+$/, '') !== '/api' ||
    apiUrl.search ||
    apiUrl.hash
  ) {
    throw new Error('VITE_API_URL must be an HTTPS URL ending in /api.');
  }
}

export const API_BASE_URL = (configuredApiUrl || '/api').replace(/\/+$/, '');
