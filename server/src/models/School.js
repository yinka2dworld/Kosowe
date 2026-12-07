import mongoose from 'mongoose';
import { baseSchemaOptions, DEFAULT_GRADING_SCALE } from './common.js';

const gradingRowSchema = new mongoose.Schema(
  {
    grade: { type: String, required: true },
    min: { type: Number, required: true, min: 0, max: 100 },
    max: { type: Number, required: true, min: 0, max: 100 },
    remark: { type: String, default: '' },
  },
  { _id: false }
);

const subscriptionSchema = new mongoose.Schema(
  {
    plan: { type: String, enum: ['growth', 'scale'], default: 'growth' },
    status: {
      type: String,
      enum: ['trialing', 'active', 'past_due', 'cancelled'],
      default: 'trialing',
    },
    trialEndsAt: Date,
    currentPeriodEnd: Date,
    billingPeriod: { type: String, enum: ['termly', 'yearly'], default: 'termly' },
    startedAt: Date,
    lastPaymentAt: Date,
    paystackCustomerCode: String,
  },
  { _id: false }
);

const settingsSchema = new mongoose.Schema(
  {
    gradingScale: { type: [gradingRowSchema], default: () => DEFAULT_GRADING_SCALE },
    ca1Max: { type: Number, default: 20, min: 0, max: 100 },
    ca2Max: { type: Number, default: 20, min: 0, max: 100 },
    examMax: { type: Number, default: 60, min: 0, max: 100 },
    attendanceDays: { type: [Number], default: [1, 2, 3, 4, 5] },
    currency: { type: String, default: 'NGN' },
    timezone: { type: String, default: 'Africa/Lagos' },
    sessionTimeoutMinutes: { type: Number, default: 60 },
  },
  { _id: false }
);

const schoolSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    type: {
      type: String,
      enum: ['primary', 'secondary', 'combined', 'nursery'],
      default: 'combined',
    },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    motto: { type: String, trim: true },
    logoUrl: { type: String, trim: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    subscription: { type: subscriptionSchema, default: () => ({}) },
    settings: { type: settingsSchema, default: () => ({}) },
  },
  baseSchemaOptions
);

schoolSchema.index({ status: 1 });

export const School = mongoose.model('School', schoolSchema);
