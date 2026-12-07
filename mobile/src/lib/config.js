import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * In development the API host is inferred from the Expo dev server so a phone
 * on the same Wi-Fi reaches the computer running `npm run dev`. In production
 * set EXPO_PUBLIC_API_URL to the deployed API, e.g.
 * https://api.kosowe.ng/api
 */
function inferBaseUrl() {
  const configured =
    String(process.env.EXPO_PUBLIC_API_URL || '').trim() ||
    String(Constants.expoConfig?.extra?.apiUrl || '').trim();

  if (configured) {
    const apiUrl = configured.replace(/\/+$/, '');
    if (!__DEV__) {
      let parsedUrl;
      try {
        parsedUrl = new URL(apiUrl);
      } catch {
        throw new Error('Set EXPO_PUBLIC_API_URL to the deployed HTTPS API URL ending in /api.');
      }
      if (
        parsedUrl.protocol !== 'https:' ||
        parsedUrl.pathname.replace(/\/+$/, '') !== '/api' ||
        parsedUrl.search ||
        parsedUrl.hash
      ) {
        throw new Error('EXPO_PUBLIC_API_URL must be an HTTPS URL ending in /api.');
      }
    }
    return apiUrl;
  }

  if (!__DEV__) {
    throw new Error('EXPO_PUBLIC_API_URL is required for production mobile builds.');
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    '';
  const host = String(hostUri).split(':')[0];

  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:5000/api`;
  }
  if (Platform.OS === 'android') return 'http://10.0.2.2:5000/api';
  return 'http://localhost:5000/api';
}

export const API_BASE_URL = inferBaseUrl().replace(/\/+$/, '');
