import { z } from 'zod';
import { NotificationSubscription } from '../models/index.js';
import { ApiError, asyncHandler } from '../utils/api.js';
import env from '../config/env.js';

const webSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(20).max(256),
    auth: z.string().min(12).max(128),
  }),
});

const expoTokenSchema = z.object({
  token: z.string().regex(/^ExponentPushToken\[[^\]]+\]$/).max(256),
});

function assertSecureWebEndpoint(endpoint) {
  const parsed = new URL(endpoint);
  const hostname = parsed.hostname.toLowerCase();
  const approvedProvider =
    hostname === 'fcm.googleapis.com' ||
    hostname === 'updates.push.services.mozilla.com' ||
    hostname.endsWith('.push.services.mozilla.com') ||
    hostname === 'web.push.apple.com' ||
    hostname.endsWith('.notify.windows.com');
  if (parsed.protocol !== 'https:' || !approvedProvider) {
    throw new ApiError(400, 'Push endpoint must use HTTPS and a supported browser push provider.');
  }
}

export const getNotificationConfig = asyncHandler(async (_req, res) => {
  res.json({
    webPushEnabled: env.webPushEnabled,
    vapidPublicKey: env.webPushEnabled ? env.webPushPublicKey : null,
  });
});

export const registerWebPush = asyncHandler(async (req, res) => {
  if (!env.webPushEnabled) {
    throw new ApiError(503, 'Web push notifications are not configured on this server.');
  }
  const subscription = webSubscriptionSchema.parse(req.body);
  assertSecureWebEndpoint(subscription.endpoint);
  await NotificationSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    {
      $set: {
        user: req.user._id,
        school: req.user.school,
        platform: 'web',
        endpoint: subscription.endpoint,
        keys: subscription.keys,
      },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.status(204).end();
});

export const unregisterWebPush = asyncHandler(async (req, res) => {
  const { endpoint } = webSubscriptionSchema.pick({ endpoint: true }).parse(req.body);
  await NotificationSubscription.deleteOne({
    endpoint,
    user: req.user._id,
    school: req.user.school,
    platform: 'web',
  });
  res.status(204).end();
});

export const registerExpoPush = asyncHandler(async (req, res) => {
  const { token } = expoTokenSchema.parse(req.body);
  await NotificationSubscription.findOneAndUpdate(
    { token },
    {
      $set: {
        user: req.user._id,
        school: req.user.school,
        platform: 'expo',
        token,
      },
      $unset: { endpoint: 1, keys: 1 },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.status(204).end();
});

export const unregisterExpoPush = asyncHandler(async (req, res) => {
  const { token } = expoTokenSchema.parse(req.body);
  await NotificationSubscription.deleteOne({
    token,
    user: req.user._id,
    school: req.user.school,
    platform: 'expo',
  });
  res.status(204).end();
});
