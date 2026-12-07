import { AcademicSession, Term } from '../models/index.js';
import { ApiError } from './api.js';

export async function getAcademicContext(schoolId) {
  const [session, term] = await Promise.all([
    AcademicSession.findOne({ school: schoolId, isCurrent: true }),
    Term.findOne({ school: schoolId, isCurrent: true }).populate('session', 'name'),
  ]);
  return { session, term };
}

/** Used by attendance/results/fees write paths that must belong to a term. */
export async function requireCurrentContext(schoolId) {
  const context = await getAcademicContext(schoolId);
  if (!context.session) {
    throw new ApiError(
      400,
      'No current academic session is set. Add one under Academics first.'
    );
  }
  if (!context.term) {
    throw new ApiError(400, 'No current term is set. Add one under Academics first.');
  }
  return context;
}
