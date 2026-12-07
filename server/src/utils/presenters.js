export function publicUser(user) {
  if (!user) return null;
  return {
    id: user._id?.toString(),
    school: user.school?.toString() || null,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: [user.firstName, user.lastName].filter(Boolean).join(' '),
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    avatarUrl: user.avatarUrl || '',
    status: user.status,
    children: (user.children || []).map((child) => String(child?._id || child)),
    lastLoginAt: user.lastLoginAt || null,
  };
}

/** Small helper to expose a consistent basic student shape in lists. */
export function studentSummary(student) {
  if (!student) return null;
  const classInfo = student.class && typeof student.class === 'object' ? student.class : null;
  return {
    id: student._id?.toString(),
    firstName: student.firstName,
    lastName: student.lastName,
    middleName: student.middleName || '',
    fullName: [student.firstName, student.middleName, student.lastName]
      .filter(Boolean)
      .join(' '),
    admissionNo: student.admissionNo,
    gender: student.gender,
    photoUrl: student.photoUrl || '',
    status: student.status,
    class: classInfo ? { id: classInfo._id?.toString(), name: classInfo.name } : student.class,
  };
}
