import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const guardianSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    relationship: {
      type: String,
      enum: ['father', 'mother', 'guardian', 'other'],
      default: 'guardian',
    },
    phone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    occupation: { type: String, trim: true },
    address: { type: String, trim: true },
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    admissionNo: { type: String, required: true, trim: true },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    middleName: { type: String, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    gender: { type: String, enum: ['male', 'female'], required: true },
    dateOfBirth: Date,
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'SchoolClass', required: true },
    status: {
      type: String,
      enum: ['active', 'graduated', 'withdrawn', 'suspended'],
      default: 'active',
    },
    admissionDate: { type: Date, default: Date.now },
    address: { type: String, trim: true },
    guardian: { type: guardianSchema, required: true },
    photoUrl: { type: String, trim: true },
    medicalNotes: { type: String, trim: true },
    house: { type: String, trim: true },
  },
  baseSchemaOptions
);

studentSchema.index({ school: 1, admissionNo: 1 }, { unique: true });
studentSchema.index({ school: 1, class: 1, status: 1 });
studentSchema.index({ user: 1 }, { unique: true, sparse: true });
studentSchema.index({ school: 1, lastName: 1, firstName: 1 });

studentSchema.virtual('fullName').get(function () {
  return [this.firstName, this.middleName, this.lastName].filter(Boolean).join(' ');
});

export const Student = mongoose.model('Student', studentSchema);

const staffSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    staffNo: { type: String, required: true, trim: true },
    designation: { type: String, trim: true, default: 'Teacher' },
    department: { type: String, trim: true },
    qualification: { type: String, trim: true },
    gender: { type: String, enum: ['male', 'female'] },
    dateJoined: { type: Date, default: Date.now },
    address: { type: String, trim: true },
    classes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SchoolClass' }],
    subjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }],
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  baseSchemaOptions
);

staffSchema.index({ school: 1, staffNo: 1 }, { unique: true });
staffSchema.index({ user: 1 }, { unique: true });

export const Staff = mongoose.model('Staff', staffSchema);
