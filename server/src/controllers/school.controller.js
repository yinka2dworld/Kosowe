import mongoose from 'mongoose';
import { z } from 'zod';
import {
  Announcement,
  Attendance,
  Invoice,
  SchoolClass,
  Staff,
  Student,
  Subject,
} from '../models/index.js';
import { ApiError, asyncHandler } from '../utils/api.js';
import { getAcademicContext } from '../utils/context.js';
import { getFeeSummary } from '../services/finance.service.js';
import { serializeSchool } from '../utils/subscription.js';
import {
  dateKey,
  formatDateInTimeZone,
  schoolDay,
  startOfDay,
} from '../utils/dates.js';
import { optionalText } from '../utils/validation.js';

async function buildAdminOverview(req) {
  const schoolId = req.user.school;
  const schoolObjectId = new mongoose.Types.ObjectId(schoolId);
  const context = await getAcademicContext(schoolId);

  const [studentCount, staffCount, classCount, subjectCount, classes] = await Promise.all([
    Student.countDocuments({ school: schoolId, status: 'active' }),
    Staff.countDocuments({ school: schoolId, status: 'active' }),
    SchoolClass.countDocuments({ school: schoolId }),
    Subject.countDocuments({ school: schoolId, isActive: true }),
    SchoolClass.find({ school: schoolId }).select('name level order').sort({ order: 1, name: 1 }),
  ]);

  const now = new Date();
  const since = schoolDay(now, -6);

  const [enrollmentRows, attendanceDocs, feeSummary, announcements, recentInvoices] =
    await Promise.all([
      Student.aggregate([
        { $match: { school: schoolObjectId, status: 'active' } },
        { $group: { _id: '$class', count: { $sum: 1 } } },
      ]),
      Attendance.find({ school: schoolId, date: { $gte: since } }).select('date records'),
      getFeeSummary(schoolId, context.term?._id),
      Announcement.find({ school: schoolId })
        .populate('author', 'firstName lastName')
        .populate('class', 'name')
        .sort({ pinned: -1, createdAt: -1 })
        .limit(5),
      Invoice.find({ school: schoolId })
        .populate('student', 'firstName lastName admissionNo')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

  const enrollmentMap = Object.fromEntries(
    enrollmentRows.map((row) => [row._id.toString(), row.count])
  );
  const enrollmentByClass = classes.map((klass) => ({
    id: klass._id.toString(),
    name: klass.name,
    students: enrollmentMap[klass._id.toString()] || 0,
  }));

  const trendMap = new Map();
  for (let index = 6; index >= 0; index -= 1) {
    const day = schoolDay(now, -index);
    trendMap.set(dateKey(day), {
      date: day,
      label: formatDateInTimeZone(day, { weekday: 'short' }),
      present: 0,
      total: 0,
      rate: null,
      marked: false,
    });
  }

  for (const doc of attendanceDocs) {
    const entry = trendMap.get(dateKey(doc.date));
    if (!entry) continue;
    entry.marked = true;
    for (const record of doc.records) {
      entry.total += 1;
      if (record.status === 'present' || record.status === 'late') entry.present += 1;
    }
  }
  const attendanceTrend = [...trendMap.values()].map((entry) => ({
    ...entry,
    rate: entry.total ? Math.round((entry.present / entry.total) * 100) : 0,
  }));

  const todayKey = dateKey(now);
  const today = attendanceTrend.find((entry) => dateKey(entry.date) === todayKey);
  const attendanceTodayRate = today?.rate || 0;

  const feeStatus = Object.entries(feeSummary.status)
    .filter(([status]) => status !== 'void')
    .map(([status, values]) => ({ status, ...values }));

  return {
    role: 'admin',
    counts: {
      students: studentCount,
      staff: staffCount,
      classes: classCount,
      subjects: subjectCount,
      attendanceToday: attendanceTodayRate,
    },
    fees: feeSummary,
    feeStatus,
    enrollmentByClass,
    attendanceTrend,
    announcements,
    recentInvoices,
    current: {
      session: context.session,
      term: context.term,
    },
  };
}

async function buildTeacherOverview(req) {
  const schoolId = req.user.school;
  const context = await getAcademicContext(schoolId);

  const staff = await Staff.findOne({ user: req.user._id, school: schoolId })
    .populate('classes', 'name level')
    .populate('subjects', 'name code');

  if (!staff) {
    return {
      role: 'teacher',
      counts: { classes: 0, students: 0, subjects: 0, attendanceToday: 0 },
      classes: [],
      announcements: [],
      current: { session: context.session, term: context.term },
    };
  }

  const formClasses = await SchoolClass.find({
    school: schoolId,
    formTeacher: staff._id,
  }).select('name level');

  const classMap = new Map();
  for (const klass of [...staff.classes, ...formClasses]) {
    classMap.set(String(klass._id), { id: klass._id.toString(), name: klass.name });
  }
  const classIds = [...classMap.keys()];

  const [studentCounts, todayAttendance, announcements] = await Promise.all([
    Student.aggregate([
      {
        $match: {
          school: new mongoose.Types.ObjectId(schoolId),
          status: 'active',
          class: { $in: classIds.map((id) => new mongoose.Types.ObjectId(id)) },
        },
      },
      { $group: { _id: '$class', count: { $sum: 1 } } },
    ]),
    Attendance.find({
      school: schoolId,
      class: { $in: classIds },
      date: startOfDay(new Date()),
    }).select('class records'),
    Announcement.find({
      school: schoolId,
      $or: [
        { audience: { $in: ['all', 'teachers'] } },
        ...(classIds.length ? [{ audience: 'class', class: { $in: classIds } }] : []),
      ],
    })
      .populate('author', 'firstName lastName')
      .sort({ pinned: -1, createdAt: -1 })
      .limit(5),
  ]);

  const countsMap = Object.fromEntries(
    studentCounts.map((row) => [row._id.toString(), row.count])
  );
  const attendanceMap = new Map(
    todayAttendance.map((doc) => [String(doc.class), doc])
  );

  let totalStudents = 0;
  let present = 0;
  let markedStudents = 0;

  const classes = [...classMap.values()].map((klass) => {
    const students = countsMap[klass.id] || 0;
    totalStudents += students;
    const doc = attendanceMap.get(klass.id);
    let rate = 0;
    if (doc) {
      markedStudents += doc.records.length;
      const presentCount = doc.records.filter(
        (record) => record.status === 'present' || record.status === 'late'
      ).length;
      present += presentCount;
      rate = doc.records.length ? Math.round((presentCount / doc.records.length) * 100) : 0;
    }
    return { ...klass, students, attendance: { marked: Boolean(doc), rate } };
  });

  return {
    role: 'teacher',
    staff: {
      id: staff._id.toString(),
      staffNo: staff.staffNo,
      designation: staff.designation,
      subjects: staff.subjects.map((subject) => ({
        id: subject._id.toString(),
        name: subject.name,
        code: subject.code,
      })),
    },
    counts: {
      classes: classes.length,
      students: totalStudents,
      subjects: staff.subjects.length,
      attendanceToday: markedStudents ? Math.round((present / markedStudents) * 100) : 0,
    },
    classes,
    announcements,
    current: {
      session: context.session,
      term: context.term,
    },
  };
}

export const getOverview = asyncHandler(async (req, res) => {
  if (req.user.role === 'teacher') {
    return res.json(await buildTeacherOverview(req));
  }
  return res.json(await buildAdminOverview(req));
});

export const getSchool = asyncHandler(async (req, res) => {
  const context = await getAcademicContext(req.user.school);
  res.json({
    school: serializeSchool(req.school),
    current: { session: context.session, term: context.term },
  });
});

const gradingRowSchema = z.object({
  grade: z.string().trim().min(1).max(5),
  min: z.coerce.number().min(0).max(100),
  max: z.coerce.number().min(0).max(100),
  remark: optionalText(60),
});

const updateSchema = z.object({
  name: z.string().trim().min(2, 'Enter the school name.').max(160).optional(),
  type: z.enum(['primary', 'secondary', 'combined', 'nursery']).optional(),
  email: z.union([z.string().trim().email('Enter a valid email.'), z.literal('')]).optional(),
  phone: optionalText(30),
  address: optionalText(300),
  motto: optionalText(160),
  logoUrl: optionalText(500),
  settings: z
    .object({
      ca1Max: z.coerce.number().int().min(0).max(100).optional(),
      ca2Max: z.coerce.number().int().min(0).max(100).optional(),
      examMax: z.coerce.number().int().min(0).max(100).optional(),
      gradingScale: z.array(gradingRowSchema).min(1).max(20).optional(),
      attendanceDays: z.array(z.coerce.number().int().min(0).max(6)).optional(),
    })
    .optional(),
});

function assertValidGradingScale(rows) {
  const seenGrades = new Set();
  for (const row of rows) {
    if (row.min > row.max) {
      throw new ApiError(400, `Grade ${row.grade}: minimum cannot be greater than maximum.`);
    }
    const normalized = row.grade.trim().toUpperCase();
    if (seenGrades.has(normalized)) {
      throw new ApiError(400, `Grade ${row.grade} appears more than once.`);
    }
    seenGrades.add(normalized);
  }

  const sorted = [...rows].sort((a, b) => a.min - b.min || a.max - b.max);
  if (sorted[0].min !== 0) {
    throw new ApiError(400, 'Grading scale must start at 0%.');
  }
  if (sorted[sorted.length - 1].max !== 100) {
    throw new ApiError(400, 'Grading scale must cover up to 100%.');
  }
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (current.min <= previous.max) {
      throw new ApiError(
        400,
        `Grade ${current.grade} overlaps with grade ${previous.grade}.`
      );
    }
    if (current.min > previous.max + 1) {
      throw new ApiError(
        400,
        `Grading scale has a gap between ${previous.max}% and ${current.min}%.`
      );
    }
  }
}

export const updateSchool = asyncHandler(async (req, res) => {
  const data = updateSchema.parse(req.body);
  const school = req.school;

  if (data.name) school.name = data.name;
  if (data.type) school.type = data.type;
  if (data.email !== undefined) school.email = data.email;
  if (data.phone !== undefined) school.phone = data.phone;
  if (data.address !== undefined) school.address = data.address;
  if (data.motto !== undefined) school.motto = data.motto;
  if (data.logoUrl !== undefined) school.logoUrl = data.logoUrl;

  if (data.settings) {
    const s = data.settings;
    if (s.ca1Max !== undefined) school.settings.ca1Max = s.ca1Max;
    if (s.ca2Max !== undefined) school.settings.ca2Max = s.ca2Max;
    if (s.examMax !== undefined) school.settings.examMax = s.examMax;
    if (s.attendanceDays) {
      school.settings.attendanceDays = [...new Set(s.attendanceDays)].sort((a, b) => a - b);
    }
    if (s.gradingScale) {
      assertValidGradingScale(s.gradingScale);
      school.settings.gradingScale = s.gradingScale;
    }
  }

  const total = school.settings.ca1Max + school.settings.ca2Max + school.settings.examMax;
  if (total !== 100) {
    throw new ApiError(400, 'CA1, CA2 and Exam maximum scores must add up to 100.');
  }

  await school.save();
  res.json({ school: serializeSchool(school), message: 'School settings updated.' });
});
