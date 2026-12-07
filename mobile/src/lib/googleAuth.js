import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { API_BASE_URL } from './config';

WebBrowser.maybeCompleteAuthSession();

const FLOW_TTL_MS = 10 * 60 * 1000;
let pendingFlow = null;

function readParam(url, key) {
  const match = new RegExp(`[?&]${key}=([^&#]*)`).exec(url);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1].replace(/\+/g, ' '));
  } catch {
    return match[1];
  }
}

/**
 * Opens Google in the system browser. The API owns the OAuth callback, then
 * deep-links back to the app with a one-time code that is exchanged for our
 * own access and refresh tokens.
 *
 * Returns null when the user closes the browser without completing sign-in, or
 * `{ code, appState }` when Google sent the app back. The appState secret never
 * travels through the deep link; it must be sent with the code to the exchange
 * endpoint, so an intercepted link is not enough to obtain a session.
 */
export async function requestGoogleLoginCode({ signup } = {}) {
  const returnTo = AuthSession.makeRedirectUri({ scheme: 'kosowe', path: 'auth' });
  const appState = Crypto.randomUUID();
  pendingFlow = { appState, createdAt: Date.now() };

  const params = [
    `returnTo=${encodeURIComponent(returnTo)}`,
    `appState=${encodeURIComponent(appState)}`,
  ];
  if (signup) {
    params.push(`signup=${encodeURIComponent(JSON.stringify(signup))}`);
  }

  let result;
  try {
    result = await WebBrowser.openAuthSessionAsync(
      `${API_BASE_URL}/auth/google/start?${params.join('&')}`,
      returnTo
    );
  } catch (requestError) {
    pendingFlow = null;
    throw requestError;
  }

  if (!result || result.type === 'cancel' || result.type === 'dismiss') {
    pendingFlow = null;
    return null;
  }
  if (result.type !== 'success' || !result.url) {
    pendingFlow = null;
    throw new Error('Google sign-in was cancelled.');
  }

  const expected = pendingFlow;
  pendingFlow = null;

  if (!expected || Date.now() - expected.createdAt > FLOW_TTL_MS) {
    throw new Error(
      'This Google sign-in link is not valid for this device. Please start again from the app.'
    );
  }

  const error = readParam(result.url, 'error');
  if (error) {
    throw new Error(
      readParam(result.url, 'error_description') || 'Google sign-in failed. Please try again.'
    );
  }

  const code = readParam(result.url, 'code');
  if (!code) {
    throw new Error('Google did not return a sign-in code. Please try again.');
  }
  return { code, appState: expected.appState };
}
