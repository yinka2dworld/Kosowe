import { z } from 'zod';
import {
  AcademicSession,
  Attendance,
  Invoice,
  Result,
  SchoolClass,
  Staff,
  Student,
  Subject,
  Term,
  User,
} from '../models/index.js';
import { ApiError, asyncHandler, escapeRegex, getPagination, listResponse } from '../utils/api.js';
import { getAcademicContext } from '../utils/context.js';
import { email, name, objectId, optionalText, password } from '../utils/validation.js';

const guardianSchema = z.object({
  name: z.string().trim().min(2, 'Enter the guardian name.').max(120),
  relationship: z.enum(['father', 'mother', 'guardian', 'other']).optional(),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  email: z.string().trim().email('Enter a valid guardian email.').optional().or(z.literal('')),
  occupation: z.string().trim().max(120).optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
});

const createStudentSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter the first name.').max(80),
  middleName: optionalText(80),
  lastName: z.string().trim().min(1, 'Enter the last name.').max(80),
  gender: z.enum(['male', 'female']),
  dateOfBirth: z.coerce.date().optional().nullable(),
  classId: objectId,
  admissionNo: z.string().trim().min(3).max(30).optional().or(z.literal('')),
  admissionDate: z.coerce.date().optional(),
  status: z.enum(['active', 'graduated', 'withdrawn', 'suspended']).optional(),
  address: optionalText(300),
  guardian: guardianSchema,
  medicalNotes: optionalText(500),
  house: optionalText(60),
});

const updateStudentSchema = createStudentSchema.partial();

async function generateAdmissionNo(schoolId) {
  const year = new Date().getFullYear();
  const prefix = `ADM/${year}/`;
  const last = await Student.findOne({
    school: schoolId,
    admissionNo: { $regex: `^${prefix}` },
  })
    .sort({ admissionNo: -1 })
    .select('admissionNo');

  let next = 1;
  if (last?.admissionNo) {
    const parsed = Number.parseInt(last.admissionNo.split('/').pop(), 10);
    if (Number.isFinite(parsed)) next = parsed + 1;
  }
  return `${prefix}${String(next).padStart(4, '0')}`;
}

async function assertClass(schoolId, classId) {
  const klass = await SchoolClass.findOne({ _id: classId, school: schoolId });
  if (!klass) throw new ApiError(400, 'Selected class does not exist.');
  return klass;
}

export const listStudents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const query = { school: req.user.school };

  if (req.query.classId) {
    await assertClass(req.user.school, req.query.classId);
    query.class = req.query.classId;
  }
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;

  if (req.query.search) {
    const search = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    query.$or = [
      { firstName: search },
      { lastName: search },
      { middleName: search },
      { admissionNo: search },
      { 'guardian.name': search },
    ];
  }

  let studentsQuery = Student.find(query);
  if (req.user.role === 'adminStaff') {
    studentsQuery = studentsQuery.select('firstName middleName lastName admissionNo class status');
  }

  const [items, total] = await Promise.all([
    studentsQuery
      .populate('class', 'name level arm')
      .sort({ lastName: 1, firstName: 1 })
      .skip(skip)
      .limit(limit),
    Student.countDocuments(query),
  ]);

  res.json(listResponse(items, total, page, limit));
});

export const createStudent = asyncHandler(async (req, res) => {
  const data = createStudentSchema.parse(req.body);
  await assertClass(req.user.school, data.classId);

  let admissionNo = data.admissionNo?.trim();
  if (admissionNo) {
    if (await Student.exists({ school: req.user.school, admissionNo })) {
      throw new ApiError(409, 'This admission number is already in use.');
    }
  }

  const payload = {
    school: req.user.school,
    firstName: data.firstName,
    middleName: data.middleName || '',
    lastName: data.lastName,
    gender: data.gender,
    dateOfBirth: data.dateOfBirth || undefined,
    class: data.classId,
    status: data.status || 'active',
    admissionDate: data.admissionDate || new Date(),
    address: data.address || '',
    guardian: data.guardian,
    medicalNotes: data.medicalNotes || '',
    house: data.house || '',
  };

  let student;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      // Regenerate on retry so a concurrent admission with the same generated
      // number does not keep colliding.
      const candidateNo = admissionNo || (await generateAdmissionNo(req.user.school));
      student = await Student.create({ ...payload, admissionNo: candidateNo });
      break;
    } catch (error) {
      if (error?.code === 11000 && !data.admissionNo && attempt < 4) continue;
      throw error;
    }
  }

  if (!student) throw new ApiError(500, 'Could not create the student. Please try again.');

  await student.populate('class', 'name level arm');
  res.status(201).json({ student, message: 'Student admitted successfully.' });
});

export const getStudent = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, school: req.user.school })
    .populate('class', 'name level arm formTeacher subjects');
  if (!student) throw new ApiError(404, 'Student not found.');

  const context = await getAcademicContext(req.user.school);
  const term = context.term;

  let attendanceSummary = { present: 0, absent: 0, late: 0, excused: 0, total: 0, rate: 0 };
  let attendanceRecords = [];
  let results = [];
  let invoices = [];
  let feeSummary = null;

  if (term) {
    const attendanceDocs = await Attendance.find({
      school: req.user.school,
      term: term._id,
      'records.student': student._id,
    })
      .select('date records.$')
      .sort({ date: -1 });

    attendanceRecords = attendanceDocs
      .map((doc) => {
        const record = doc.records?.[0];
        return record
          ? { date: doc.date, status: record.status, remark: record.remark || '' }
          : null;
      })
      .filter(Boolean);

    for (const record of attendanceRecords) {
      attendanceSummary[record.status] = (attendanceSummary[record.status] || 0) + 1;
    }
    attendanceSummary.total = attendanceRecords.length;
    attendanceSummary.rate = attendanceRecords.length
      ? Math.round(((attendanceSummary.present + attendanceSummary.late) / attendanceRecords.length) * 100)
      : 0;

    results = await Result.find({
      school: req.user.school,
      student: student._id,
      term: term._id,
    })
      .populate('subject', 'name code')
      .sort({ createdAt: 1 });

    if (req.user.role === 'admin') {
      invoices = await Invoice.find({
        school: req.user.school,
        student: student._id,
        term: term._id,
      }).sort({ createdAt: -1 });

      feeSummary = invoices.reduce(
        (acc, invoice) => {
          if (invoice.status === 'void') return acc;
          acc.billed += invoice.total;
          acc.paid += invoice.amountPaid;
          return acc;
        },
        { billed: 0, paid: 0 }
      );
      feeSummary.outstanding = Math.max(0, feeSummary.billed - feeSummary.paid);
    }

  }

  res.json({
    student,
    current: context,
    attendance: { summary: attendanceSummary, records: attendanceRecords.slice(0, 20) },
    results: req.user.role === 'admin' || req.user.role === 'teacher' ? results : [],
    fees: req.user.role === 'admin' ? { summary: feeSummary, invoices } : null,
  });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const data = updateStudentSchema.parse(req.body);
  const student = await Student.findOne({ _id: req.params.id, school: req.user.school });
  if (!student) throw new ApiError(404, 'Student not found.');

  if (data.classId) {
    await assertClass(req.user.school, data.classId);
    student.class = data.classId;
  }
  if (data.admissionNo !== undefined) {
    if (data.admissionNo) {
      const duplicate = await Student.exists({
        school: req.user.school,
        admissionNo: data.admissionNo,
        _id: { $ne: student._id },
      });
      if (duplicate) throw new ApiError(409, 'This admission number is already in use.');
      student.admissionNo = data.admissionNo;
    }
  }
  if (data.firstName) student.firstName = data.firstName;
  if (data.middleName !== undefined) student.middleName = data.middleName;
  if (data.lastName) student.lastName = data.lastName;
  if (data.gender) student.gender = data.gender;
  if (data.dateOfBirth !== undefined) student.dateOfBirth = data.dateOfBirth || undefined;
  if (data.admissionDate) student.admissionDate = data.admissionDate;
  if (data.status) student.status = data.status;
  if (data.address !== undefined) student.address = data.address;
  if (data.guardian) student.guardian = data.guardian;
  if (data.medicalNotes !== undefined) student.medicalNotes = data.medicalNotes;
  if (data.house !== undefined) student.house = data.house;

  await student.save();

  // Keep any legacy linked account in step with the student's enrollment status.
  if (student.user) {
    await User.updateOne(
      { _id: student.user },
      { $set: { status: student.status === 'active' ? 'active' : 'inactive' } }
    );
  }

  await student.populate('class', 'name level arm');
  res.json({ student, message: 'Student updated.' });
});

export const archiveStudent = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ _id: req.params.id, school: req.user.school });
  if (!student) throw new ApiError(404, 'Student not found.');
  student.status = 'withdrawn';
  await student.save();
  if (student.user) {
    await User.updateOne({ _id: student.user }, { $set: { status: 'inactive' } });
  }
  res.json({ message: 'Student archived. Historical records are preserved.' });
});

const staffClassSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter the first name.').max(80),
  lastName: z.string().trim().min(1, 'Enter the last name.').max(80),
  email,
  password,
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  staffNo: z.string().trim().min(2).max(30).optional().or(z.literal('')),
  designation: optionalText(80),
  department: optionalText(80),
  qualification: optionalText(120),
  gender: z.enum(['male', 'female']).optional(),
  dateJoined: z.coerce.date().optional(),
  address: optionalText(300),
  role: z.enum(['teacher', 'adminStaff']).optional().default('teacher'),
  classIds: z.array(objectId).optional().default([]),
  subjectIds: z.array(objectId).optional().default([]),
  status: z.enum(['active', 'inactive']).optional(),
});

const updateStaffSchema = staffClassSchema.partial().extend({
  email: email.optional(),
  password: password.optional(),
});

async function generateStaffNo(schoolId) {
  const year = new Date().getFullYear();
  const prefix = `STF/${year}/`;
  const last = await Staff.findOne({
    school: schoolId,
    staffNo: { $regex: `^${prefix}` },
  })
    .sort({ staffNo: -1 })
    .select('staffNo');
  let next = 1;
  if (last?.staffNo) {
    const parsed = Number.parseInt(last.staffNo.split('/').pop(), 10);
    if (Number.isFinite(parsed)) next = parsed + 1;
  }
  return `${prefix}${String(next).padStart(4, '0')}`;
}

async function validateStaffAssignments(schoolId, classIds = [], subjectIds = []) {
  const uniqueClasses = [...new Set(classIds)];
  const uniqueSubjects = [...new Set(subjectIds)];

  if (uniqueClasses.length) {
    const count = await SchoolClass.countDocuments({ school: schoolId, _id: { $in: uniqueClasses } });
    if (count !== uniqueClasses.length) throw new ApiError(400, 'One or more classes do not exist.');
  }
  if (uniqueSubjects.length) {
    const count = await Subject.countDocuments({ school: schoolId, _id: { $in: uniqueSubjects } });
    if (count !== uniqueSubjects.length) throw new ApiError(400, 'One or more subjects do not exist.');
  }
  return { classes: uniqueClasses, subjects: uniqueSubjects };
}

export const listStaff = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, { defaultLimit: 30 });
  const query = { school: req.user.school };

  if (req.query.search) {
    const search = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    const userIds = await User.find({
      school: req.user.school,
      role: { $in: ['teacher', 'adminStaff'] },
      $or: [{ firstName: search }, { lastName: search }, { email: search }],
    }).distinct('_id');
    query.$or = [{ staffNo: search }, { user: { $in: userIds } }];
  }
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;

  const [items, total] = await Promise.all([
    Staff.find(query)
      .populate('user', 'firstName lastName email phone avatarUrl status role')
      .populate('classes', 'name level')
      .populate('subjects', 'name code')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit),
    Staff.countDocuments(query),
  ]);

  res.json(listResponse(items, total, page, limit));
});

export const createStaff = asyncHandler(async (req, res) => {
  const data = staffClassSchema.parse(req.body);
  const assignments = data.role === 'teacher'
    ? await validateStaffAssignments(req.user.school, data.classIds, data.subjectIds)
    : { classes: [], subjects: [] };

  if (data.email) {
    const existing = await User.exists({ email: data.email });
    if (existing) throw new ApiError(409, 'An account with this email already exists.');
  }

  let staffNo = data.staffNo?.trim();
  if (staffNo && (await Staff.exists({ school: req.user.school, staffNo }))) {
    throw new ApiError(409, 'This staff number is already in use.');
  }
  if (!staffNo) staffNo = await generateStaffNo(req.user.school);

  const user = new User({
    school: req.user.school,
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    phone: data.phone || '',
    role: data.role,
    status: data.status || 'active',
  });
  await user.setPassword(data.password);

  let staff;
  try {
    await user.save();
    staff = await Staff.create({
      school: req.user.school,
      user: user._id,
      staffNo,
      designation: data.designation || (data.role === 'teacher' ? 'Teacher' : 'Administrative Staff'),
      department: data.department || '',
      qualification: data.qualification || '',
      gender: data.gender,
      dateJoined: data.dateJoined || new Date(),
      address: data.address || '',
      classes: assignments.classes,
      subjects: assignments.subjects,
      status: data.status || 'active',
    });
  } catch (error) {
    if (user._id) await User.deleteOne({ _id: user._id }).catch(() => {});
    throw error;
  }

  await staff.populate([
    { path: 'user', select: 'firstName lastName email phone avatarUrl status role' },
    { path: 'classes', select: 'name level' },
    { path: 'subjects', select: 'name code' },
  ]);

  res.status(201).json({
    staff,
    message: 'Staff account created. Share the login details securely.',
  });
});

export const updateStaff = asyncHandler(async (req, res) => {
  const data = updateStaffSchema.parse(req.body);
  const staff = await Staff.findOne({ _id: req.params.id, school: req.user.school });
  if (!staff) throw new ApiError(404, 'Staff member not found.');

  const user = await User.findOne({ _id: staff.user, school: req.user.school });
  if (!user) throw new ApiError(404, 'Linked user account not found.');

  const nextRole = data.role || user.role;

  // Validate everything that can fail before mutating and saving either record.
  if (data.email && data.email !== user.email) {
    if (await User.exists({ email: data.email, _id: { $ne: user._id } })) {
      throw new ApiError(409, 'An account with this email already exists.');
    }
  }
  if (data.role === 'adminStaff' && user.role === 'teacher') {
    const formClasses = await SchoolClass.find({
      school: req.user.school,
      formTeacher: staff._id,
    }).select('name');
    if (formClasses.length) {
      throw new ApiError(
        409,
        `Reassign this staff member as form teacher first: ${formClasses.map((klass) => klass.name).join(', ')}.`
      );
    }
  }
  if (data.staffNo !== undefined && data.staffNo) {
    if (
      await Staff.exists({
        school: req.user.school,
        staffNo: data.staffNo,
        _id: { $ne: staff._id },
      })
    ) {
      throw new ApiError(409, 'This staff number is already in use.');
    }
  }
  let assignments = null;
  if (
    nextRole === 'teacher' &&
    (data.classIds !== undefined || data.subjectIds !== undefined)
  ) {
    assignments = await validateStaffAssignments(
      req.user.school,
      data.classIds ?? staff.classes.map(String),
      data.subjectIds ?? staff.subjects.map(String)
    );
  }

  if (data.email && data.email !== user.email) user.email = data.email;
  if (data.firstName) user.firstName = data.firstName;
  if (data.lastName) user.lastName = data.lastName;
  if (data.phone !== undefined) user.phone = data.phone;
  if (data.status) {
    staff.status = data.status;
    user.status = data.status === 'active' ? 'active' : 'inactive';
  }
  if (data.role) {
    user.role = data.role;
    if (data.role === 'adminStaff') {
      staff.classes = [];
      staff.subjects = [];
    }
  }
  if (data.password) await user.setPassword(data.password);
  await user.save();

  if (data.staffNo !== undefined && data.staffNo) staff.staffNo = data.staffNo;
  if (data.designation !== undefined) staff.designation = data.designation;
  if (data.department !== undefined) staff.department = data.department;
  if (data.qualification !== undefined) staff.qualification = data.qualification;
  if (data.gender) staff.gender = data.gender;
  if (data.dateJoined) staff.dateJoined = data.dateJoined;
  if (data.address !== undefined) staff.address = data.address;
  if (assignments) {
    staff.classes = assignments.classes;
    staff.subjects = assignments.subjects;
  }
  await staff.save();

  await staff.populate([
    { path: 'user', select: 'firstName lastName email phone avatarUrl status role' },
    { path: 'classes', select: 'name level' },
    { path: 'subjects', select: 'name code' },
  ]);

  res.json({ staff, message: 'Staff member updated.' });
});

export const archiveStaff = asyncHandler(async (req, res) => {
  const staff = await Staff.findOne({ _id: req.params.id, school: req.user.school });
  if (!staff) throw new ApiError(404, 'Staff member not found.');

  const formClasses = await SchoolClass.find({
    school: req.user.school,
    formTeacher: staff._id,
  }).select('name');
  if (formClasses.length) {
    throw new ApiError(
      409,
      `Reassign this staff member as form teacher first: ${formClasses.map((c) => c.name).join(', ')}.`
    );
  }

  staff.status = 'inactive';
  await staff.save();
  await User.updateOne({ _id: staff.user }, { $set: { status: 'inactive' } });
  res.json({ message: 'Staff member archived. Their records are preserved.' });
});

export { createStudentSchema };
