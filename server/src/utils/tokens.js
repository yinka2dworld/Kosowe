import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { GoogleLoginCode, RefreshToken } from '../models/User.js';
import { ApiError } from './api.js';
import { addDays } from './dates.js';

const REFRESH_COOKIE_NAME = 'kosowe_refresh';

export function signAccessToken(user) {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
    school: user.school?.toString() || null,
    type: 'access',
  };
  return jwt.sign(payload, env.jwtAccessSecret, { expiresIn: env.accessTokenTtl });
}

export function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtAccessSecret);
    if (payload.type !== 'access') throw new Error('Wrong token type');
    return payload;
  } catch {
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }
}

export function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export async function issueRefreshToken(userId, req) {
  const raw = crypto.randomBytes(48).toString('hex');
  await RefreshToken.create({
    user: userId,
    tokenHash: hashToken(raw),
    expiresAt: addDays(new Date(), env.refreshTokenDays),
    createdByIp: req.ip,
    userAgent: req.get('user-agent')?.slice(0, 300),
  });
  return raw;
}

export async function rotateRefreshToken(rawToken, req) {
  if (!rawToken) throw new ApiError(401, 'Refresh token is required.');

  const existing = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) });

  if (!existing) {
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }

  // A revoked token being used again usually means it was copied. Treat it as
  // a compromise and invalidate every active session for the account.
  if (existing.revokedAt) {
    await revokeAllRefreshTokens(existing.user);
    throw new ApiError(401, 'This session is no longer valid. Please sign in again.');
  }

  if (existing.expiresAt <= new Date()) {
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }

  // Revoke atomically so two concurrent refreshes cannot both succeed.
  const revoked = await RefreshToken.findOneAndUpdate(
    { _id: existing._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );
  if (!revoked) {
    throw new ApiError(401, 'This session is no longer valid. Please sign in again.');
  }

  const newToken = await issueRefreshToken(existing.user, req);
  return { userId: existing.user, refreshToken: newToken };
}

/** Issue a short-lived, single-use code used to hand a mobile Google login back to the app. */
export async function issueGoogleLoginCode(userId, req, appState) {
  if (!userId || !appState) {
    throw new ApiError(400, 'This Google sign-in attempt is incomplete. Please start again.');
  }
  const raw = crypto.randomBytes(32).toString('base64url');
  await GoogleLoginCode.create({
    user: userId,
    codeHash: hashToken(raw),
    appStateHash: hashToken(appState),
    expiresAt: new Date(Date.now() + 2 * 60 * 1000),
    createdByIp: req.ip,
    userAgent: req.get('user-agent')?.slice(0, 300),
  });
  return raw;
}

/** Atomically consume a Google login code. Returns the user id, or null if invalid. */
export async function consumeGoogleLoginCode(raw, appState) {
  if (!raw || !appState) return null;
  const record = await GoogleLoginCode.findOneAndUpdate(
    {
      codeHash: hashToken(raw),
      appStateHash: hashToken(appState),
      usedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { usedAt: new Date() } },
    { new: true }
  );
  return record?.user || null;
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  await RefreshToken.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function revokeAllRefreshTokens(userId) {
  await RefreshToken.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export { REFRESH_COOKIE_NAME };
