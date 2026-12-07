import { normalizeProductionApiUrl } from './apiUrl.js';

const configuredApiUrl = String(import.meta.env.VITE_API_URL || '').trim();

export const API_BASE_URL = import.meta.env.PROD
  ? normalizeProductionApiUrl(configuredApiUrl)
  : (configuredApiUrl || '/api').replace(/\/+$/, '');
