import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const notificationSubscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    platform: { type: String, enum: ['expo'], required: true },
    token: { type: String, trim: true, required: true },
  },
  baseSchemaOptions
);

notificationSubscriptionSchema.index({ token: 1 }, { unique: true });
notificationSubscriptionSchema.index({ school: 1, user: 1, platform: 1 });

export const NotificationSubscription = mongoose.model(
  'NotificationSubscription',
  notificationSubscriptionSchema
);
