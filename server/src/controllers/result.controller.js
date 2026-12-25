import mongoose from 'mongoose';
import { z } from 'zod';
import {
  AcademicSession,
  Attendance,
  Result,
  School,
  SchoolClass,
  Student,
  Subject,
  Term,
} from '../models/index.js';
import { ApiError, asyncHandler } from '../utils/api.js';
import { assertCanEnterScores, assertCanManageClass } from '../utils/access.js';
import { getAcademicContext } from '../utils/context.js';
import { averageOf, descriptorFor, findGradeRow, gradeResult } from '../utils/grading.js';
import { objectId } from '../utils/validation.js';
import { studentSummary } from '../utils/presenters.js';
import { countMissingResultPairs } from '../utils/result-completeness.js';

const cellsSchema = z.object({
  classId: objectId,
  subjectId: objectId,
  termId: objectId.optional(),
  records: z
    .array(
      z.object({
        studentId: objectId,
        ca1: z.coerce.number().min(0).default(0),
        ca2: z.coerce.number().min(0).default(0),
        exam: z.coerce.number().min(0).default(0),
        remark: z.string().trim().max(240).optional().or(z.literal('')),
      })
    )
    .min(1, 'No scores were provided.'),
});

const publishSchema = z.object({
  classId: objectId,
  subjectId: objectId,
  termId: objectId,
});

const classReportQuerySchema = z.object({
  classId: objectId,
  termId: objectId.optional(),
});

async function resolveTerm(schoolId, termId) {
  if (termId) {
    const term = await Term.findOne({ _id: termId, school: schoolId }).populate(
      'session',
      'name'
    );
    if (!term) throw new ApiError(404, 'Term not found.');
    return term;
  }
  const context = await getAcademicContext(schoolId);
  if (!context.term) throw new ApiError(400, 'No current term is set.');
  return context.term;
}

async function assertClassAndSubject(schoolId, classId, subjectId) {
  const [klass, subject] = await Promise.all([
    SchoolClass.findOne({ _id: classId, school: schoolId }).select('name level arm'),
    Subject.findOne({ _id: subjectId, school: schoolId }).select('name code'),
  ]);
  if (!klass) throw new ApiError(404, 'Class not found.');
  if (!subject) throw new ApiError(404, 'Subject not found.');
  return { klass, subject };
}

function attendanceSummary(records = []) {
  const summary = { present: 0, absent: 0, late: 0, excused: 0, total: 0, rate: 0 };
  for (const record of records) {
    if (summary[record.status] !== undefined) summary[record.status] += 1;
    summary.total += 1;
  }
  summary.rate = summary.total
    ? Math.round(((summary.present + summary.late) / summary.total) * 100)
    : 0;
  return summary;
}

/** Full report card with class position. Used by web and the mobile portal. */
export async function buildStudentReport({
  schoolId,
  studentId,
  termId,
  includeDrafts = false,
}) {
  const student = await Student.findOne({ _id: studentId, school: schoolId }).populate(
    'class',
    'name level arm'
  );
  if (!student) throw new ApiError(404, 'Student not found.');

  const term = await resolveTerm(schoolId, termId);
  const school = await School.findById(schoolId);

  const results = await Result.find({
    school: schoolId,
    student: student._id,
    term: term._id,
    ...(includeDrafts ? {} : { status: 'published' }),
  })
    .populate('subject', 'name code')
    .sort({ createdAt: 1 });

  const average = averageOf(results.map((result) => result.total));

  const classId = student.class?._id || student.class;
  const ranking = classId
    ? await Result.aggregate([
        {
          $match: {
            school: new mongoose.Types.ObjectId(schoolId),
            class: new mongoose.Types.ObjectId(classId),
            term: new mongoose.Types.ObjectId(term._id),
            status: 'published',
          },
        },
        {
          $group: {
            _id: '$student',
            total: { $sum: '$total' },
            subjects: { $sum: 1 },
          },
        },
        { $match: { subjects: { $gt: 0 } } },
        { $project: { average: { $divide: ['$total', '$subjects'] } } },
        { $sort: { average: -1 } },
      ])
    : [];

  let position = null;
  let previousAverage = null;
  let currentRank = 0;
  ranking.forEach((row, index) => {
    if (previousAverage === null || row.average !== previousAverage) {
      currentRank = index + 1;
      previousAverage = row.average;
    }
    if (String(row._id) === String(student._id)) position = currentRank;
  });

  const attendanceDocs = await Attendance.find({
    school: schoolId,
    term: term._id,
    'records.student': student._id,
  })
    .select('date records.$')
    .sort({ date: -1 });

  const attendanceRecords = attendanceDocs
    .map((doc) => doc.records?.[0])
    .filter(Boolean);
  const attendance = attendanceSummary(attendanceRecords);

  const gradingScale = school?.settings?.gradingScale || [];
  const averageGradeRow = findGradeRow(gradingScale, average);

  return {
    student: {
      ...studentSummary(student),
      class: student.class
        ? { id: student.class._id.toString(), name: student.class.name }
        : null,
    },
    term: {
      id: term._id.toString(),
      name: term.name,
      session: term.session
        ? { id: term.session._id?.toString(), name: term.session.name }
        : null,
    },
    results: results.map((result) => ({
      id: result._id.toString(),
      subject: result.subject
        ? { id: result.subject._id.toString(), name: result.subject.name, code: result.subject.code }
        : null,
      scores: result.scores,
      total: result.total,
      grade: result.grade,
      remark: result.remark,
      teacherRemark: result.teacherRemark,
      status: result.status,
    })),
    summary: {
      subjects: results.length,
      total: results.reduce((sum, result) => sum + result.total, 0),
      average,
      grade: averageGradeRow?.grade || '',
      position,
      outOf: ranking.length,
      attendance,
      descriptor: descriptorFor(average),
    },
  };
}

export const getResultSheet = asyncHandler(async (req, res) => {
  const { classId, subjectId } = req.query;
  if (!classId || !subjectId) throw new ApiError(400, 'Select a class and subject.');

  const { klass, subject } = await assertClassAndSubject(
    req.user.school,
    classId,
    subjectId
  );
  await assertCanEnterScores(req.user, klass._id, subject._id);

  const term = await resolveTerm(req.user.school, req.query.termId);
  const school = await School.findById(req.user.school);

  const [students, results] = await Promise.all([
    Student.find({ school: req.user.school, class: klass._id, status: 'active' })
      .select('firstName middleName lastName admissionNo gender')
      .sort({ lastName: 1, firstName: 1 }),
    Result.find({
      school: req.user.school,
      class: klass._id,
      subject: subject._id,
      term: term._id,
    }),
  ]);

  const resultByStudent = new Map(results.map((result) => [String(result.student), result]));
  const rows = students.map((student) => {
    const result = resultByStudent.get(String(student._id));
    return {
      student: studentSummary(student),
      resultId: result?._id?.toString() || null,
      scores: result?.scores || { ca1: 0, ca2: 0, exam: 0 },
      total: result?.total ?? 0,
      grade: result?.grade || '',
      remark: result?.remark || '',
      status: result?.status || 'draft',
    };
  });

  res.json({
    class: { id: klass._id.toString(), name: klass.name },
    subject: { id: subject._id.toString(), name: subject.name, code: subject.code },
    term: {
      id: term._id.toString(),
      name: term.name,
      session: term.session?.name || null,
    },
    settings: {
      ca1Max: school.settings.ca1Max,
      ca2Max: school.settings.ca2Max,
      examMax: school.settings.examMax,
      gradingScale: school.settings.gradingScale,
    },
    rows,
    publishedCount: results.filter((result) => result.status === 'published').length,
  });
});

export const saveResults = asyncHandler(async (req, res) => {
  const data = cellsSchema.parse(req.body);
  const { klass, subject } = await assertClassAndSubject(
    req.user.school,
    data.classId,
    data.subjectId
  );
  await assertCanEnterScores(req.user, klass._id, subject._id);

  const term = await resolveTerm(req.user.school, data.termId);
  const school = await School.findById(req.user.school);

  const students = await Student.find({
    school: req.user.school,
    class: klass._id,
    status: 'active',
  }).select('_id');
  const validIds = new Set(students.map((student) => String(student._id)));

  const ids = data.records.map((record) => record.studentId);
  if (new Set(ids).size !== ids.length) {
    throw new ApiError(400, 'Duplicate students in the result sheet.');
  }

  const existing = await Result.find({
    school: req.user.school,
    subject: subject._id,
    term: term._id,
    student: { $in: ids },
  }).select('student status');
  const publishedStudentIds = new Set(
    existing.filter((result) => result.status === 'published').map((result) => String(result.student))
  );

  if (publishedStudentIds.size && req.user.role !== 'admin') {
    throw new ApiError(
      409,
      'Some of these results are already published. Ask an administrator to unpublish before editing.'
    );
  }

  const operations = [];
  for (const record of data.records) {
    if (!validIds.has(record.studentId)) {
      throw new ApiError(400, 'One or more students are not active in this class.');
    }
    const { total, grade, remark } = gradeResult({
      scores: record,
      settings: school.settings,
    });

    operations.push({
      updateOne: {
        filter: {
          school: req.user.school,
          student: record.studentId,
          subject: subject._id,
          term: term._id,
        },
        update: {
          $set: {
            class: klass._id,
            session: term.session?._id || term.session,
            scores: { ca1: record.ca1, ca2: record.ca2, exam: record.exam },
            total,
            grade,
            remark: record.remark || remark,
            enteredBy: req.user._id,
          },
          $setOnInsert: { status: 'draft' },
        },
        upsert: true,
      },
    });
  }

  if (!operations.length) throw new ApiError(400, 'No scores were provided.');
  const outcome = await Result.bulkWrite(operations);
  const saved = outcome.upsertedCount + outcome.modifiedCount + outcome.matchedCount;

  res.json({
    saved,
    message: `Results saved for ${klass.name} — ${subject.name} (${term.name}).`,
  });
});

export const publishResults = asyncHandler(async (req, res) => {
  const data = publishSchema.parse(req.body);
  const { klass, subject } = await assertClassAndSubject(
    req.user.school,
    data.classId,
    data.subjectId
  );
  const term = await resolveTerm(req.user.school, data.termId);

  const activeStudentIds = await Student.find({
    school: req.user.school,
    class: klass._id,
    status: 'active',
  }).distinct('_id');

  const scoredStudentIds = await Result.find({
    school: req.user.school,
    class: klass._id,
    subject: subject._id,
    term: term._id,
  }).distinct('student');

  const scored = new Set(scoredStudentIds.map(String));
  const missing = activeStudentIds.filter((studentId) => !scored.has(String(studentId)));

  const outcome = await Result.updateMany(
    {
      school: req.user.school,
      class: klass._id,
      subject: subject._id,
      term: term._id,
    },
    { $set: { status: 'published' } }
  );

  res.json({
    published: outcome.modifiedCount,
    missing: missing.length,
    message:
      missing.length > 0
        ? `Published results. ${missing.length} active student(s) have no score yet.`
        : 'Results published.',
  });
});

export const unpublishResults = asyncHandler(async (req, res) => {
  const data = publishSchema.parse(req.body);
  const { klass, subject } = await assertClassAndSubject(
    req.user.school,
    data.classId,
    data.subjectId
  );
  const term = await resolveTerm(req.user.school, data.termId);
  const outcome = await Result.updateMany(
    {
      school: req.user.school,
      class: klass._id,
      subject: subject._id,
      term: term._id,
    },
    { $set: { status: 'draft' } }
  );
  res.json({ unpublished: outcome.modifiedCount, message: 'Results returned to draft.' });
});

export const getReport = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') {
    const student = await Student.findOne({
      _id: req.params.studentId,
      school: req.user.school,
    }).select('class');
    if (!student) throw new ApiError(404, 'Student not found.');
    await assertCanManageClass(req.user, student.class);
  }

  const report = await buildStudentReport({
    schoolId: req.user.school,
    studentId: req.params.studentId,
    termId: req.query.termId,
    includeDrafts: req.user.role === 'admin',
  });
  res.json(report);
});

export const getClassReport = asyncHandler(async (req, res) => {
  const { classId, termId } = classReportQuerySchema.parse(req.query);
  const schoolId = req.user.school;
  const klass = await SchoolClass.findOne({ _id: classId, school: schoolId }).select(
    'name subjects'
  );
  if (!klass) throw new ApiError(404, 'Class not found.');
  await assertCanManageClass(req.user, klass._id);

  const term = await resolveTerm(schoolId, termId);
  const school = await School.findById(schoolId);
  const students = await Student.find({
    school: schoolId,
    class: klass._id,
    status: 'active',
  })
    .select('firstName middleName lastName admissionNo gender status')
    .sort({ lastName: 1, firstName: 1 });
  if (!students.length) {
    throw new ApiError(409, 'This class has no active students to include in a report.');
  }

  const subjectFilter = { school: schoolId, isActive: true };
  if (klass.subjects.length) subjectFilter._id = { $in: klass.subjects };
  const subjects = await Subject.find(subjectFilter).select('name code').sort({ name: 1 });
  if (!subjects.length) {
    throw new ApiError(409, 'This class has no active subjects configured for results.');
  }

  const studentIds = students.map((student) => student._id);
  const subjectIds = subjects.map((subject) => subject._id);
  const resultRecords = await Result.find({
    school: schoolId,
    class: klass._id,
    term: term._id,
    student: { $in: studentIds },
    subject: { $in: subjectIds },
  })
    .populate('subject', 'name code')
    .sort({ createdAt: 1 });

  const includeDrafts = req.user.role === 'admin';
  const missingResults = countMissingResultPairs(studentIds, subjectIds, resultRecords, {
    publishedOnly: !includeDrafts,
  });
  if (missingResults) {
    throw new ApiError(
      409,
      `Class reports are not ready: ${missingResults} student-subject result(s) are missing or unpublished.`
    );
  }

  const publishedRanking = await Result.aggregate([
    {
      $match: {
        school: new mongoose.Types.ObjectId(schoolId),
        class: klass._id,
        term: term._id,
        student: { $in: studentIds },
        subject: { $in: subjectIds },
        ...(includeDrafts ? {} : { status: 'published' }),
      },
    },
    {
      $group: {
        _id: '$student',
        total: { $sum: '$total' },
        subjects: { $sum: 1 },
      },
    },
    { $match: { subjects: { $gt: 0 } } },
    { $project: { average: { $divide: ['$total', '$subjects'] } } },
    { $sort: { average: -1 } },
  ]);
  const positions = new Map();
  let previousAverage = null;
  let currentRank = 0;
  publishedRanking.forEach((row, index) => {
    if (previousAverage === null || row.average !== previousAverage) {
      currentRank = index + 1;
      previousAverage = row.average;
    }
    positions.set(String(row._id), currentRank);
  });

  const studentIdSet = new Set(studentIds.map(String));
  const attendanceByStudent = new Map();
  const attendanceDocs = await Attendance.find({
    school: schoolId,
    term: term._id,
    'records.student': { $in: studentIds },
  }).select('records');
  for (const attendanceDoc of attendanceDocs) {
    for (const record of attendanceDoc.records) {
      const id = String(record.student);
      if (!studentIdSet.has(id)) continue;
      const records = attendanceByStudent.get(id) || [];
      records.push(record);
      attendanceByStudent.set(id, records);
    }
  }

  const resultsByStudent = new Map();
  for (const result of resultRecords) {
    if (!includeDrafts && result.status !== 'published') continue;
    const id = String(result.student);
    const results = resultsByStudent.get(id) || [];
    results.push(result);
    resultsByStudent.set(id, results);
  }

  const gradingScale = school?.settings?.gradingScale || [];
  const termData = {
    id: term._id.toString(),
    name: term.name,
    session: term.session
      ? { id: term.session._id?.toString(), name: term.session.name }
      : null,
  };
  const classData = { id: klass._id.toString(), name: klass.name };
  const reports = students.map((student) => {
    const id = String(student._id);
    const results = resultsByStudent.get(id) || [];
    const average = averageOf(results.map((result) => result.total));
    const averageGrade = findGradeRow(gradingScale, average);

    return {
      student: {
        ...studentSummary(student),
        class: classData,
      },
      term: termData,
      results: results.map((result) => ({
        id: result._id.toString(),
        subject: result.subject
          ? {
              id: result.subject._id.toString(),
              name: result.subject.name,
              code: result.subject.code,
            }
          : null,
        scores: result.scores,
        total: result.total,
        grade: result.grade,
        remark: result.remark,
        teacherRemark: result.teacherRemark,
        status: result.status,
      })),
      summary: {
        subjects: results.length,
        total: results.reduce((sum, result) => sum + result.total, 0),
        average,
        grade: averageGrade?.grade || '',
        position: positions.get(id) || null,
        outOf: publishedRanking.length,
        attendance: attendanceSummary(attendanceByStudent.get(id)),
        descriptor: descriptorFor(average),
      },
    };
  });

  res.json({
    class: classData,
    term: termData,
    subjects: subjects.map((subject) => ({
      id: subject._id.toString(),
      name: subject.name,
      code: subject.code,
    })),
    reports,
  });
});

export const getTermsForResults = asyncHandler(async (req, res) => {
  const [sessions, terms] = await Promise.all([
    AcademicSession.find({ school: req.user.school }).sort({ startDate: -1 }),
    Term.find({ school: req.user.school }).populate('session', 'name').sort({ startDate: 1 }),
  ]);
  res.json({ sessions, terms });
});
