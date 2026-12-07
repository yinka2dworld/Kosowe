import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const attendanceRecordSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'excused'],
      default: 'present',
    },
    remark: { type: String, trim: true, maxlength: 240 },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'SchoolClass', required: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'Term', required: true },
    date: { type: Date, required: true },
    records: { type: [attendanceRecordSchema], default: [] },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  baseSchemaOptions
);

attendanceSchema.index({ school: 1, class: 1, date: 1 }, { unique: true });
attendanceSchema.index({ school: 1, term: 1, date: -1 });
attendanceSchema.index({ school: 1, 'records.student': 1, date: -1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
