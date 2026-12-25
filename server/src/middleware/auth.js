import { User, School } from '../models/index.js';
import { ROLE_VALUES } from '../models/common.js';
import { ApiError } from '../utils/api.js';
import { verifyAccessToken } from '../utils/tokens.js';

/** Authenticate an access token and attach the tenant school to the request. */
export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required.');
    }

    const payload = verifyAccessToken(header.slice(7));
    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user || user.status !== 'active') {
      throw new ApiError(401, 'This account is no longer active.');
    }
    // Changing a password revokes access tokens issued before the change.
    const passwordChangedAt = user.passwordChangedAt
      ? Math.floor(new Date(user.passwordChangedAt).getTime() / 1000)
      : null;
    if (passwordChangedAt && payload.iat && payload.iat < passwordChangedAt) {
      throw new ApiError(401, 'Your password was changed. Please sign in again.');
    }
    if (!ROLE_VALUES.includes(user.role)) {
      throw new ApiError(403, 'This account role is no longer supported. Contact your school admin.');
    }

    let school = null;
    if (user.school) {
      school = await School.findById(user.school);
      if (!school) throw new ApiError(403, 'School account not found.');
      if (school.status === 'suspended') {
        throw new ApiError(
          403,
          'This school account has been suspended. Please contact Kosowe support (RainIO Technologies Limited).'
        );
      }
    }

    req.user = user;
    req.school = school;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required.'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action.'));
    }
    return next();
  };
}
