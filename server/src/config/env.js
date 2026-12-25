import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { TRIAL_DAYS, TRIAL_SESSIONS, TRIAL_TERMS } from '../utils/plans.js';

// Resolve the local environment file from the server package rather than from
// the shell's current directory. This keeps `node server/src/index.js` and
// VS Code launches from the repository root working consistently.
dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env'),
});

const isProd = process.env.NODE_ENV === 'production';
const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY || '';
const paystackPublicKey = process.env.PAYSTACK_PUBLIC_KEY || '';
function getPaystackKeyMode(secretKey, publicKey) {
  if (!secretKey && !publicKey) return null;
  if (!secretKey || !publicKey) {
    throw new Error('Set both PAYSTACK_SECRET_KEY and PAYSTACK_PUBLIC_KEY, or neither.');
  }

  const secretMode = secretKey.startsWith('sk_test_')
    ? 'test'
    : secretKey.startsWith('sk_live_')
      ? 'live'
      : null;
  const publicMode = publicKey.startsWith('pk_test_')
    ? 'test'
    : publicKey.startsWith('pk_live_')
      ? 'live'
      : null;

  if (!secretMode || !publicMode) {
    throw new Error('Paystack keys must be valid test or live keys.');
  }
  if (secretMode !== publicMode) {
    throw new Error('Paystack public and secret keys must use the same mode.');
  }
  return secretMode;
}

function validateHttpsOrigin(name, value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid HTTPS origin without a path.`);
  }
  if (url.protocol !== 'https:' || url.origin !== value) {
    throw new Error(`${name} must be a valid HTTPS origin without a path.`);
  }
}

function validateHttpsUrl(name, value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid HTTPS URL.`);
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new Error(`${name} must be a valid HTTPS URL.`);
  }
}

const paystackKeyMode = getPaystackKeyMode(paystackSecretKey, paystackPublicKey);

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kosowe',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'kosowe-dev-access-secret-change-in-production',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'kosowe-dev-refresh-secret-change-in-production',
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '12h',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS || 30),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  /** Public origin of this API, used to build OAuth callback URLs behind proxies. */
  publicApiUrl: process.env.API_PUBLIC_URL || '',
  trialDays: TRIAL_DAYS,
  trialTerms: TRIAL_TERMS,
  trialSessions: TRIAL_SESSIONS,
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || '',
  googleStateSecret:
    process.env.GOOGLE_STATE_SECRET ||
    process.env.JWT_ACCESS_SECRET ||
    'kosowe-dev-google-state-secret-change-in-production',
  paystackSecretKey,
  paystackPublicKey,
  paystackKeyMode,
};

if (isProd) {
  const missing = [];
  if (!process.env.JWT_ACCESS_SECRET) missing.push('JWT_ACCESS_SECRET');
  if (!process.env.JWT_REFRESH_SECRET) missing.push('JWT_REFRESH_SECRET');
  if (!process.env.MONGODB_URI) missing.push('MONGODB_URI');
  if (!process.env.CLIENT_URL) missing.push('CLIENT_URL');
  if (missing.length) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }
  if (env.jwtAccessSecret.trim() !== env.jwtAccessSecret || Buffer.byteLength(env.jwtAccessSecret) < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 bytes and contain no surrounding whitespace.');
  }
  if (env.jwtRefreshSecret.trim() !== env.jwtRefreshSecret || Buffer.byteLength(env.jwtRefreshSecret) < 32) {
    throw new Error('JWT_REFRESH_SECRET must be at least 32 bytes and contain no surrounding whitespace.');
  }
  if (env.jwtAccessSecret === env.jwtRefreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values.');
  }

  const clientOrigins = env.clientUrl
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (!clientOrigins.length) {
    throw new Error('CLIENT_URL must contain at least one HTTPS origin.');
  }
  clientOrigins.forEach((origin) => validateHttpsOrigin('CLIENT_URL', origin));
  if (env.publicApiUrl) validateHttpsOrigin('API_PUBLIC_URL', env.publicApiUrl);
  if (env.googleRedirectUri) {
    validateHttpsUrl('GOOGLE_REDIRECT_URI', env.googleRedirectUri);
    if (new URL(env.googleRedirectUri).pathname !== '/api/auth/google/callback') {
      throw new Error('GOOGLE_REDIRECT_URI must end in /api/auth/google/callback.');
    }
  }

  if (Boolean(env.googleClientId) !== Boolean(env.googleClientSecret)) {
    throw new Error('Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither.');
  }
  if (env.googleClientId && !env.publicApiUrl && !env.googleRedirectUri) {
    throw new Error('Set API_PUBLIC_URL or GOOGLE_REDIRECT_URI when Google sign-in is enabled.');
  }
  if (!paystackKeyMode) {
    throw new Error('Set PAYSTACK_SECRET_KEY and PAYSTACK_PUBLIC_KEY for production billing.');
  }
  if (paystackKeyMode !== 'live') {
    throw new Error('Paystack test keys cannot be used when NODE_ENV=production.');
  }
} else if (Boolean(env.googleClientId) !== Boolean(env.googleClientSecret)) {
  console.warn(
    '[auth] Google sign-in is disabled: set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
  );
}

export default env;
