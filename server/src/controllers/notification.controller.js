import { z } from 'zod';
import { NotificationSubscription } from '../models/index.js';
import { asyncHandler } from '../utils/api.js';

const expoTokenSchema = z.object({
  token: z.string().regex(/^ExponentPushToken\[[^\]]+\]$/).max(256),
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
