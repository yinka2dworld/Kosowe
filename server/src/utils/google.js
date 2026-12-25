import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import env from '../config/env.js';
import { ApiError } from './api.js';

const googleClient = new OAuth2Client();
const STATE_AUDIENCE = 'kosowe-google-oauth';

export function googleEnabled() {
  return Boolean(env.googleClientId && env.googleClientSecret);
}

/** The exact callback registered on the Google Cloud OAuth client. */
export function googleCallbackUrl(req) {
  if (env.googleRedirectUri) return env.googleRedirectUri;
  const base = (env.publicApiUrl || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  return `${base}/api/auth/google/callback`;
}

export function createCodeChallenge(verifier) {
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}

export function assertGoogleNonce(payload, expectedNonce) {
  if (!expectedNonce || payload?.nonce !== expectedNonce) {
    throw new ApiError(401, 'Google sign-in security check failed. Please try again.');
  }
}

export function buildGoogleAuthorizationUrl({ state, redirectUri, codeChallenge, nonce }) {
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    nonce,
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function verifyGoogleIdToken(idToken, expectedNonce) {
  if (!googleEnabled()) {
    throw new ApiError(503, 'Google sign-in is not configured on this server.');
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Google sign-in could not be verified. Please try again.');
  }

  if (!payload?.sub || !payload.email) {
    throw new ApiError(401, 'Google did not return an email address for this account.');
  }
  if (payload.email_verified !== true) {
    throw new ApiError(401, 'Your Google email address is not verified.');
  }
  if (expectedNonce) assertGoogleNonce(payload, expectedNonce);

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    firstName: payload.given_name || '',
    lastName: payload.family_name || '',
    avatarUrl: payload.picture || '',
    emailVerifiedAt: new Date(),
  };
}

export async function exchangeGoogleCode({ code, redirectUri, codeVerifier, nonce }) {
  if (!nonce) {
    throw new ApiError(400, 'Google sign-in security check is missing. Please try again.');
  }
  let response;
  try {
    response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: codeVerifier,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new ApiError(
      502,
      error?.name === 'TimeoutError'
        ? 'Google sign-in timed out. Please try again.'
        : 'Could not reach Google to complete sign-in. Please try again.'
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id_token) {
    throw new ApiError(
      401,
      data.error_description || 'Google sign-in could not be completed. Please try again.'
    );
  }

  return verifyGoogleIdToken(data.id_token, nonce);
}

export function signGoogleState(payload) {
  return jwt.sign(payload, env.googleStateSecret, {
    expiresIn: '10m',
    audience: STATE_AUDIENCE,
  });
}

export function verifyGoogleState(token) {
  try {
    const payload = jwt.verify(token, env.googleStateSecret, { audience: STATE_AUDIENCE });
    if (payload.type !== 'google_state') throw new Error('Wrong token type');
    return payload;
  } catch {
    throw new ApiError(400, 'This Google sign-in attempt has expired. Please try again.');
  }
}

/**
 * Deep links are handed the one-time login code, so only app schemes and local
 * development URLs are accepted as redirect targets.
 */
export function assertSafeReturnTo(returnTo) {
  let url;
  try {
    url = new URL(returnTo);
  } catch {
    throw new ApiError(400, 'Invalid Google sign-in redirect URL.');
  }

  if (url.protocol === 'kosowe:') return url.toString();
  if (!env.isProd && (url.protocol === 'exp:' || url.protocol === 'exps:')) {
    return url.toString();
  }
  if (
    !env.isProd &&
    ['http:', 'https:'].includes(url.protocol) &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  ) {
    return url.toString();
  }

  throw new ApiError(400, 'Invalid Google sign-in redirect URL.');
}
