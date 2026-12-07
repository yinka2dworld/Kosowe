import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const notificationSubscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    platform: { type: String, enum: ['web', 'expo'], required: true },
    endpoint: { type: String, trim: true },
    keys: {
      p256dh: { type: String, trim: true },
      auth: { type: String, trim: true },
    },
    token: { type: String, trim: true },
  },
  baseSchemaOptions
);

notificationSubscriptionSchema.index({ endpoint: 1 }, { unique: true, sparse: true });
notificationSubscriptionSchema.index({ token: 1 }, { unique: true, sparse: true });
notificationSubscriptionSchema.index({ school: 1, user: 1, platform: 1 });

export const NotificationSubscription = mongoose.model(
  'NotificationSubscription',
  notificationSubscriptionSchema
);
