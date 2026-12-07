import { z } from 'zod';
import {
  AcademicSession,
  Attendance,
  Announcement,
  Invoice,
  Result,
  SchoolClass,
  Staff,
  Student,
  Subject,
  Term,
  TERM_NAMES,
} from '../models/index.js';
import { ApiError, asyncHandler } from '../utils/api.js';
import { objectId, optionalText } from '../utils/validation.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const sessionSchema = z.object({
  name: z.string().trim().min(4, 'Enter a session name, e.g. 2026/2027.').max(40),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isCurrent: z.coerce.boolean().optional(),
});

const termSchema = z.object({
  sessionId: objectId,
  name: z.enum(TERM_NAMES),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isCurrent: z.coerce.boolean().optional(),
});

const classSchema = z.object({
  name: z.string().trim().min(1, 'Enter a class name.').max(60),
  level: optionalText(40),
  arm: optionalText(20),
  capacity: z.coerce.number().int().min(1).max(500).optional(),
  formTeacher: objectId.optional().nullable().or(z.literal('')),
  subjectIds: z.array(objectId).optional().default([]),
  order: z.coerce.number().int().min(0).optional(),
});

const subjectSchema = z.object({
  name: z.string().trim().min(1, 'Enter a subject name.').max(80),
  code: z.string().trim().min(1, 'Enter a subject code.').max(12),
  isActive: z.coerce.boolean().optional(),
});

function assertDateRange(startDate, endDate, minimumDays = 1) {
  if (!(endDate > startDate)) throw new ApiError(400, 'End date must be after start date.');
  if (endDate.getTime() - startDate.getTime() < minimumDays * DAY_MS) {
    throw new ApiError(400, `Date range must be at least ${minimumDays} day(s).`);
  }
}

/** Split a session into three equal terms so onboarding is one step. */
function buildTerms(startDate, endDate) {
  const total = endDate.getTime() - startDate.getTime();
  const start = startDate.getTime();
  const third = Math.floor(total / 3);
  return [
    {
      name: 'First Term',
      startDate: new Date(start),
      endDate: new Date(start + third - DAY_MS),
    },
    {
      name: 'Second Term',
      startDate: new Date(start + third),
      endDate: new Date(start + 2 * third - DAY_MS),
    },
    {
      name: 'Third Term',
      startDate: new Date(start + 2 * third),
      endDate: new Date(endDate),
    },
  ];
}

async function clearTermCurrent(schoolId, exceptTermId = null) {
  await Term.updateMany(
    { school: schoolId, isCurrent: true, ...(exceptTermId ? { _id: { $ne: exceptTermId } } : {}) },
    { $set: { isCurrent: false } }
  );
}

async function setSessionCurrent(schoolId, session) {
  await AcademicSession.updateMany(
    { school: schoolId, _id: { $ne: session._id }, isCurrent: true },
    { $set: { isCurrent: false } }
  );
  session.isCurrent = true;
  await session.save();

  const firstTerm = await Term.findOne({ school: schoolId, session: session._id }).sort({
    startDate: 1,
  });
  if (firstTerm) {
    await clearTermCurrent(schoolId, firstTerm._id);
    firstTerm.isCurrent = true;
    await firstTerm.save();
  }
}

async function setTermCurrent(schoolId, term) {
  await clearTermCurrent(schoolId, term._id);
  term.isCurrent = true;
  await term.save();

  await AcademicSession.updateMany(
    { school: schoolId, _id: { $ne: term.session }, isCurrent: true },
    { $set: { isCurrent: false } }
  );
  await AcademicSession.updateOne(
    { school: schoolId, _id: term.session, isCurrent: false },
    { $set: { isCurrent: true } }
  );
}

async function validateSubjects(schoolId, subjectIds = []) {
  if (!subjectIds.length) return [];
  const count = await Subject.countDocuments({
    school: schoolId,
    _id: { $in: subjectIds },
  });
  if (count !== new Set(subjectIds).size) {
    throw new ApiError(400, 'One or more selected subjects do not exist.');
  }
  return [...new Set(subjectIds)];
}

async function validateStaff(schoolId, staffId) {
  if (!staffId) return null;
  const staff = await Staff.findOne({ _id: staffId, school: schoolId });
  if (!staff) throw new ApiError(400, 'Selected form teacher does not exist.');
  return staff._id;
}

export const bootstrap = asyncHandler(async (req, res) => {
  const schoolId = req.user.school;
  const [sessions, terms, classes, subjects, studentCounts, currentSession, currentTerm] =
    await Promise.all([
      AcademicSession.find({ school: schoolId }).sort({ startDate: -1 }),
      Term.find({ school: schoolId }).sort({ startDate: 1 }),
      SchoolClass.find({ school: schoolId })
        .sort({ order: 1, name: 1 })
        .populate({
          path: 'formTeacher',
          select: 'staffNo user',
          populate: { path: 'user', select: 'firstName lastName' },
        })
        .populate('subjects', 'name code'),
      Subject.find({ school: schoolId }).sort({ name: 1 }),
      Student.aggregate([
        { $match: { school: req.user.school, status: 'active' } },
        { $group: { _id: '$class', count: { $sum: 1 } } },
      ]),
      AcademicSession.findOne({ school: schoolId, isCurrent: true }),
      Term.findOne({ school: schoolId, isCurrent: true }),
    ]);

  const countsByClass = Object.fromEntries(studentCounts.map((row) => [row._id.toString(), row.count]));

  res.json({
    sessions,
    terms,
    classes: classes.map((klass) => ({
      ...klass.toJSON(),
      studentCount: countsByClass[klass._id.toString()] || 0,
    })),
    subjects,
    current: { session: currentSession, term: currentTerm },
  });
});

export const createSession = asyncHandler(async (req, res) => {
  const data = sessionSchema.parse(req.body);
  assertDateRange(data.startDate, data.endDate, 30);

  const schoolId = req.user.school;
  if (await AcademicSession.exists({ school: schoolId, name: data.name })) {
    throw new ApiError(409, 'An academic session with this name already exists.');
  }

  const isFirstSession = !(await AcademicSession.exists({ school: schoolId }));
  const session = await AcademicSession.create({
    school: schoolId,
    name: data.name,
    startDate: data.startDate,
    endDate: data.endDate,
    isCurrent: false,
  });

  await Term.insertMany(
    buildTerms(data.startDate, data.endDate).map((term) => ({ ...term, school: schoolId, session: session._id }))
  );

  if (data.isCurrent || isFirstSession) {
    await setSessionCurrent(schoolId, session);
  }

  res.status(201).json({ session: await AcademicSession.findById(session._id), message: 'Session created with three terms.' });
});

export const updateSession = asyncHandler(async (req, res) => {
  const data = sessionSchema.partial().parse(req.body);
  const session = await AcademicSession.findOne({ _id: req.params.id, school: req.user.school });
  if (!session) throw new ApiError(404, 'Session not found.');

  if (data.startDate) session.startDate = data.startDate;
  if (data.endDate) session.endDate = data.endDate;
  if (data.name) session.name = data.name;
  assertDateRange(session.startDate, session.endDate, 30);
  await session.save();

  if (data.isCurrent === true) await setSessionCurrent(req.user.school, session);

  res.json({ session, message: 'Session updated.' });
});

export const deleteSession = asyncHandler(async (req, res) => {
  const session = await AcademicSession.findOne({ _id: req.params.id, school: req.user.school });
  if (!session) throw new ApiError(404, 'Session not found.');
  if (session.isCurrent) throw new ApiError(409, 'You cannot delete the current session.');

  const termIds = await Term.find({ school: req.user.school, session: session._id }).distinct('_id');
  const [attendance, results, invoices] = await Promise.all([
    Attendance.countDocuments({ school: req.user.school, session: session._id }),
    Result.countDocuments({ school: req.user.school, session: session._id }),
    Invoice.countDocuments({ school: req.user.school, session: session._id }),
  ]);
  if (attendance + results + invoices > 0) {
    throw new ApiError(409, 'This session has academic records and cannot be deleted.');
  }

  await Promise.all([
    Term.deleteMany({ school: req.user.school, session: session._id, _id: { $in: termIds } }),
    AcademicSession.deleteOne({ _id: session._id }),
  ]);
  res.status(204).end();
});

export const setCurrentSession = asyncHandler(async (req, res) => {
  const session = await AcademicSession.findOne({ _id: req.params.id, school: req.user.school });
  if (!session) throw new ApiError(404, 'Session not found.');
  await setSessionCurrent(req.user.school, session);
  res.json({ session, message: 'Current session updated.' });
});

export const createTerm = asyncHandler(async (req, res) => {
  const data = termSchema.parse(req.body);
  assertDateRange(data.startDate, data.endDate, 1);
  const session = await AcademicSession.findOne({ _id: data.sessionId, school: req.user.school });
  if (!session) throw new ApiError(400, 'Selected session does not exist.');

  const term = await Term.create({
    school: req.user.school,
    session: session._id,
    name: data.name,
    startDate: data.startDate,
    endDate: data.endDate,
    isCurrent: false,
  });
  if (data.isCurrent) await setTermCurrent(req.user.school, term);
  res.status(201).json({ term, message: 'Term created.' });
});

export const updateTerm = asyncHandler(async (req, res) => {
  const data = termSchema.partial().parse(req.body);
  const term = await Term.findOne({ _id: req.params.id, school: req.user.school });
  if (!term) throw new ApiError(404, 'Term not found.');

  if (data.name) term.name = data.name;
  if (data.startDate) term.startDate = data.startDate;
  if (data.endDate) term.endDate = data.endDate;
  if (data.sessionId) {
    const session = await AcademicSession.findOne({ _id: data.sessionId, school: req.user.school });
    if (!session) throw new ApiError(400, 'Selected session does not exist.');
    term.session = session._id;
  }
  assertDateRange(term.startDate, term.endDate, 1);
  await term.save();
  if (data.isCurrent === true) await setTermCurrent(req.user.school, term);

  res.json({ term, message: 'Term updated.' });
});

export const deleteTerm = asyncHandler(async (req, res) => {
  const term = await Term.findOne({ _id: req.params.id, school: req.user.school });
  if (!term) throw new ApiError(404, 'Term not found.');
  if (term.isCurrent) throw new ApiError(409, 'You cannot delete the current term.');

  const [attendance, results, invoices] = await Promise.all([
    Attendance.countDocuments({ school: req.user.school, term: term._id }),
    Result.countDocuments({ school: req.user.school, term: term._id }),
    Invoice.countDocuments({ school: req.user.school, term: term._id }),
  ]);
  if (attendance + results + invoices > 0) {
    throw new ApiError(409, 'This term has academic records and cannot be deleted.');
  }
  await term.deleteOne();
  res.status(204).end();
});

export const setCurrentTerm = asyncHandler(async (req, res) => {
  const term = await Term.findOne({ _id: req.params.id, school: req.user.school });
  if (!term) throw new ApiError(404, 'Term not found.');
  await setTermCurrent(req.user.school, term);
  res.json({ term, message: 'Current term updated.' });
});

export const createClass = asyncHandler(async (req, res) => {
  const data = classSchema.parse(req.body);
  const subjectIds = await validateSubjects(req.user.school, data.subjectIds);
  const formTeacher = await validateStaff(req.user.school, data.formTeacher || null);

  const klass = await SchoolClass.create({
    school: req.user.school,
    name: data.name,
    level: data.level || '',
    arm: data.arm || '',
    capacity: data.capacity || 40,
    formTeacher: formTeacher || undefined,
    subjects: subjectIds,
    order: data.order || 0,
  });

  res.status(201).json({ class: klass, message: 'Class created.' });
});

export const updateClass = asyncHandler(async (req, res) => {
  const data = classSchema.partial().parse(req.body);
  const klass = await SchoolClass.findOne({ _id: req.params.id, school: req.user.school });
  if (!klass) throw new ApiError(404, 'Class not found.');

  if (data.name !== undefined) klass.name = data.name;
  if (data.level !== undefined) klass.level = data.level;
  if (data.arm !== undefined) klass.arm = data.arm;
  if (data.capacity !== undefined) klass.capacity = data.capacity;
  if (data.order !== undefined) klass.order = data.order;
  if (data.subjectIds !== undefined) klass.subjects = await validateSubjects(req.user.school, data.subjectIds);
  if (data.formTeacher !== undefined) {
    klass.formTeacher = data.formTeacher
      ? await validateStaff(req.user.school, data.formTeacher)
      : undefined;
  }
  await klass.save();
  res.json({ class: klass, message: 'Class updated.' });
});

export const deleteClass = asyncHandler(async (req, res) => {
  const klass = await SchoolClass.findOne({ _id: req.params.id, school: req.user.school });
  if (!klass) throw new ApiError(404, 'Class not found.');

  const [students, attendance, results, invoices, announcements] = await Promise.all([
    Student.countDocuments({ school: req.user.school, class: klass._id }),
    Attendance.countDocuments({ school: req.user.school, class: klass._id }),
    Result.countDocuments({ school: req.user.school, class: klass._id }),
    Invoice.countDocuments({ school: req.user.school, class: klass._id }),
    Announcement.countDocuments({ school: req.user.school, class: klass._id }),
  ]);
  if (students > 0) throw new ApiError(409, 'Move or archive the students in this class first.');
  if (attendance + results + invoices + announcements > 0) {
    throw new ApiError(409, 'This class has historical records and cannot be deleted.');
  }

  await Staff.updateMany({ school: req.user.school }, { $pull: { classes: klass._id } });
  await klass.deleteOne();
  res.status(204).end();
});

export const createSubject = asyncHandler(async (req, res) => {
  const data = subjectSchema.parse(req.body);
  const subject = await Subject.create({
    school: req.user.school,
    name: data.name,
    code: data.code.toUpperCase(),
    isActive: data.isActive ?? true,
  });
  res.status(201).json({ subject, message: 'Subject created.' });
});

export const updateSubject = asyncHandler(async (req, res) => {
  const data = subjectSchema.partial().parse(req.body);
  const subject = await Subject.findOne({ _id: req.params.id, school: req.user.school });
  if (!subject) throw new ApiError(404, 'Subject not found.');
  if (data.name) subject.name = data.name;
  if (data.code) subject.code = data.code.toUpperCase();
  if (data.isActive !== undefined) subject.isActive = data.isActive;
  await subject.save();
  res.json({ subject, message: 'Subject updated.' });
});

export const deleteSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findOne({ _id: req.params.id, school: req.user.school });
  if (!subject) throw new ApiError(404, 'Subject not found.');

  const [classes, results] = await Promise.all([
    SchoolClass.countDocuments({ school: req.user.school, subjects: subject._id }),
    Result.countDocuments({ school: req.user.school, subject: subject._id }),
  ]);
  if (classes + results > 0) {
    throw new ApiError(409, 'This subject is in use. Deactivate it instead of deleting it.');
  }
  await subject.deleteOne();
  res.status(204).end();
});
