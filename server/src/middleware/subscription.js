import { ApiError } from '../utils/api.js';
import { subscriptionState } from '../utils/subscription.js';

/** Billing and authentication routes stay available so a school can renew. */
export function subscriptionGuard(req, _res, next) {
  if (req.method === 'OPTIONS') return next();
  if (!req.user) return next(new ApiError(401, 'Authentication required.'));
  if (req.user.role === 'superadmin') return next();
  if (!req.school) return next(new ApiError(403, 'School account not found.'));

  const state = subscriptionState(req.school.subscription);
  if (!state.hasAccess) {
    return next(
      new ApiError(
        402,
        'Your trial or subscription has expired. Renew your subscription to restore access.',
        { code: 'SUBSCRIPTION_REQUIRED' }
      )
    );
  }
  return next();
}
