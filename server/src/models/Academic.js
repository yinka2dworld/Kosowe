import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const academicSessionSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false },
  },
  baseSchemaOptions
);

academicSessionSchema.index({ school: 1, name: 1 }, { unique: true });
academicSessionSchema.index({ school: 1, isCurrent: 1 });

export const AcademicSession = mongoose.model('AcademicSession', academicSessionSchema);

const TERM_NAMES = ['First Term', 'Second Term', 'Third Term'];

const termSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
      required: true,
      index: true,
    },
    name: { type: String, enum: TERM_NAMES, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false },
  },
  baseSchemaOptions
);

termSchema.index({ school: 1, session: 1, name: 1 }, { unique: true });
termSchema.index({ school: 1, isCurrent: 1 });
termSchema.statics.NAMES = TERM_NAMES;

export const Term = mongoose.model('Term', termSchema);

const classSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    level: { type: String, trim: true },
    arm: { type: String, trim: true },
    capacity: { type: Number, min: 1, default: 40 },
    formTeacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    subjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }],
    order: { type: Number, default: 0 },
  },
  baseSchemaOptions
);

classSchema.index({ school: 1, name: 1 }, { unique: true });
classSchema.index({ school: 1, order: 1, name: 1 });

export const SchoolClass = mongoose.model('SchoolClass', classSchema);

const subjectSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, uppercase: true, trim: true, maxlength: 12 },
    isActive: { type: Boolean, default: true },
  },
  baseSchemaOptions
);

subjectSchema.index({ school: 1, code: 1 }, { unique: true });
subjectSchema.index({ school: 1, name: 1 });

export const Subject = mongoose.model('Subject', subjectSchema);

export { TERM_NAMES };
