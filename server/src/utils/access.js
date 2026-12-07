import { Staff, SchoolClass } from '../models/index.js';
import { ApiError } from './api.js';

export async function getStaffProfile(userId) {
  return Staff.findOne({ user: userId }).populate('classes', 'name level arm').populate(
    'subjects',
    'name code'
  );
}

function idOf(value) {
  return String(value?._id || value);
}

/**
 * Admins can manage any class. Teachers are limited to classes assigned to
 * their staff profile (or classes where they are the form teacher).
 */
export async function assertCanManageClass(user, classId) {
  if (user.role === 'admin') return null;
  if (user.role !== 'teacher') throw new ApiError(403, 'You do not have access to this class.');

  const staff = await Staff.findOne({ school: user.school, user: user._id });
  if (!staff || staff.status !== 'active') {
    throw new ApiError(403, 'No active staff profile was found for your account.');
  }

  const assigned = (staff.classes || []).some((entry) => idOf(entry) === String(classId));
  const isFormTeacher = await SchoolClass.exists({
    _id: classId,
    school: user.school,
    formTeacher: staff._id,
  });

  if (!assigned && !isFormTeacher) {
    throw new ApiError(403, 'You are not assigned to this class.');
  }
  return staff;
}

export async function assertCanEnterScores(user, classId, subjectId) {
  if (user.role === 'admin') return null;

  const staff = await assertCanManageClass(user, classId);
  const teachesSubject = (staff.subjects || []).some(
    (entry) => idOf(entry) === String(subjectId)
  );
  const isFormTeacher = await SchoolClass.exists({
    _id: classId,
    school: user.school,
    formTeacher: staff._id,
  });

  if (!teachesSubject && !isFormTeacher) {
    throw new ApiError(403, 'You are not assigned to teach this subject.');
  }
  return staff;
}
