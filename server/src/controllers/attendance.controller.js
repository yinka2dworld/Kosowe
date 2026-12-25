import { z } from 'zod';
import { Attendance, SchoolClass, Student } from '../models/index.js';
import { ApiError, asyncHandler } from '../utils/api.js';
import { assertCanManageClass } from '../utils/access.js';
import { requireCurrentContext } from '../utils/context.js';
import { formatDateInTimeZone, startOfDay } from '../utils/dates.js';
import { objectId } from '../utils/validation.js';
import { studentSummary } from '../utils/presenters.js';

const saveSchema = z.object({
  classId: objectId,
  date: z.coerce.date().optional(),
  records: z
    .array(
      z.object({
        studentId: objectId,
        status: z.enum(['present', 'absent', 'late', 'excused']),
        remark: z.string().trim().max(240).optional().or(z.literal('')),
      })
    )
    .min(1, 'No attendance records were provided.'),
});

const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'excused'];

function summarise(records = []) {
  const summary = { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
  for (const record of records) {
    if (ATTENDANCE_STATUSES.includes(record.status)) {
      summary[record.status] += 1;
      summary.total += 1;
    }
  }
  summary.rate = summary.total
    ? Math.round(((summary.present + summary.late) / summary.total) * 100)
    : 0;
  return summary;
}

function resolveDate(raw) {
  const date = raw ? new Date(raw) : new Date();
  if (Number.isNaN(date.getTime())) throw new ApiError(400, 'Invalid attendance date.');
  const day = startOfDay(date);
  if (day.getTime() > startOfDay(new Date()).getTime()) {
    throw new ApiError(400, 'You cannot mark attendance for a future date.');
  }
  return day;
}

export const getAttendance = asyncHandler(async (req, res) => {
  const classId = req.query.classId;
  if (!classId) throw new ApiError(400, 'Select a class.');
  const klass = await SchoolClass.findOne({ _id: classId, school: req.user.school }).select(
    'name level arm'
  );
  if (!klass) throw new ApiError(404, 'Class not found.');

  await assertCanManageClass(req.user, klass._id);

  const { session, term } = await requireCurrentContext(req.user.school);
  const date = resolveDate(req.query.date);

  const [students, existing] = await Promise.all([
    Student.find({ school: req.user.school, class: klass._id, status: 'active' })
      .select('firstName middleName lastName admissionNo gender photoUrl')
      .sort({ lastName: 1, firstName: 1 }),
    Attendance.findOne({ school: req.user.school, class: klass._id, date }),
  ]);

  const savedByStudent = new Map(
    (existing?.records || []).map((record) => [String(record.student), record])
  );

  const records = students.map((student) => {
    const saved = savedByStudent.get(String(student._id));
    return {
      student: studentSummary(student),
      status: saved?.status || null,
      remark: saved?.remark || '',
    };
  });

  res.json({
    class: { id: klass._id.toString(), name: klass.name },
    date,
    session: { id: session._id.toString(), name: session.name },
    term: { id: term._id.toString(), name: term.name },
    marked: Boolean(existing),
    markedBy: existing?.markedBy || null,
    records,
    summary: summarise(existing?.records || []),
  });
});

export const saveAttendance = asyncHandler(async (req, res) => {
  const data = saveSchema.parse(req.body);
  const klass = await SchoolClass.findOne({ _id: data.classId, school: req.user.school }).select(
    'name'
  );
  if (!klass) throw new ApiError(404, 'Class not found.');

  await assertCanManageClass(req.user, klass._id);

  const { session, term } = await requireCurrentContext(req.user.school);
  const date = resolveDate(data.date);

  const termStart = startOfDay(term.startDate);
  const termEnd = startOfDay(term.endDate);
  if (date < termStart || date > termEnd) {
    throw new ApiError(400, `This date is outside ${term.name}.`);
  }

  const students = await Student.find({
    school: req.user.school,
    class: klass._id,
    status: 'active',
  }).select('_id');
  const validIds = new Set(students.map((student) => String(student._id)));

  const seen = new Set();
  const records = [];
  for (const record of data.records) {
    if (!validIds.has(record.studentId)) {
      throw new ApiError(400, 'One or more students are not active in this class.');
    }
    if (seen.has(record.studentId)) {
      throw new ApiError(400, 'Duplicate student in attendance records.');
    }
    seen.add(record.studentId);
    records.push({
      student: record.studentId,
      status: record.status,
      remark: record.remark || '',
    });
  }

  const attendance = await Attendance.findOneAndUpdate(
    { school: req.user.school, class: klass._id, date },
    {
      $set: {
        session: session._id,
        term: term._id,
        records,
        markedBy: req.user._id,
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  res.json({
    attendance,
    summary: summarise(attendance.records),
    message: `Attendance saved for ${klass.name} — ${formatDateInTimeZone(date, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}.`,
  });
});
