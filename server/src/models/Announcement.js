import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const announcementSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    audience: {
      type: String,
      enum: ['all', 'teachers', 'students', 'parents', 'class'],
      default: 'all',
      index: true,
    },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'SchoolClass' },
    pinned: { type: Boolean, default: false },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    publishedAt: { type: Date, default: Date.now },
  },
  baseSchemaOptions
);

announcementSchema.index({ school: 1, pinned: -1, createdAt: -1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
