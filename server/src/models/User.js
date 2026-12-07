import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { baseSchemaOptions, ROLE_VALUES } from './common.js';

const userSchema = new mongoose.Schema(
  {
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      index: true,
      required() {
        return this.role !== 'superadmin';
      },
    },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    // Optional so accounts created through Google can exist without a password.
    passwordHash: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true },
    emailVerifiedAt: Date,
    role: { type: String, enum: ROLE_VALUES, default: 'admin' },
    phone: { type: String, trim: true },
    avatarUrl: { type: String, trim: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    lastLoginAt: Date,
    passwordChangedAt: Date,
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_doc, ret) {
        ret.id = ret._id?.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

userSchema.virtual('fullName').get(function () {
  return [this.firstName, this.lastName].filter(Boolean).join(' ');
});

userSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 12);
  this.passwordChangedAt = new Date();
};

userSchema.methods.comparePassword = function comparePassword(password) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(password, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);

const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    createdByIp: String,
    userAgent: String,
  },
  { timestamps: true }
);

// Mongo TTL: expired refresh tokens are removed automatically.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);

const googleLoginCodeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    codeHash: { type: String, required: true, unique: true },
    // Hash of the app-side secret that requested this code. A deep link alone
    // does not reveal it, so intercepted links cannot be exchanged.
    appStateHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: Date,
    createdByIp: String,
    userAgent: String,
  },
  { timestamps: true }
);

// One-time codes are short lived and removed automatically after expiry.
googleLoginCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const GoogleLoginCode = mongoose.model('GoogleLoginCode', googleLoginCodeSchema);
