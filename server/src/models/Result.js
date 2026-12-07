import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const resultSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'SchoolClass', required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'Term', required: true, index: true },
    scores: {
      ca1: { type: Number, default: 0, min: 0 },
      ca2: { type: Number, default: 0, min: 0 },
      exam: { type: Number, default: 0, min: 0 },
    },
    total: { type: Number, default: 0, min: 0, max: 100 },
    grade: { type: String, default: '' },
    remark: { type: String, default: '', trim: true, maxlength: 240 },
    teacherRemark: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  baseSchemaOptions
);

resultSchema.index({ school: 1, student: 1, subject: 1, term: 1 }, { unique: true });
resultSchema.index({ school: 1, class: 1, term: 1, status: 1 });

resultSchema.virtual('percentage').get(function () {
  return this.total;
});

export const Result = mongoose.model('Result', resultSchema);
