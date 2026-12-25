import { daysBetween } from './dates.js';
import { PLAN_PERIOD_DAYS, TRIAL_DAYS } from './plans.js';

/**
 * A school has access when it is on a live trial or a paid subscription
 * whose current period has not lapsed.
 */
export function subscriptionState(subscription = {}, now = new Date()) {
  const trialEndsAt = subscription.trialEndsAt ? new Date(subscription.trialEndsAt) : null;
  const currentPeriodEnd = subscription.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd)
    : null;

  const trialActive = subscription.status === 'trialing' && trialEndsAt && trialEndsAt > now;
  const paidActive =
    subscription.status === 'active' && (!currentPeriodEnd || currentPeriodEnd > now);

  const hasAccess = Boolean(trialActive || paidActive);
  const trialDaysLeft = trialActive ? Math.max(0, daysBetween(now, trialEndsAt)) : 0;
  const periodDaysLeft =
    paidActive && currentPeriodEnd ? Math.max(0, daysBetween(now, currentPeriodEnd)) : 0;

  let label = 'Trial';
  if (subscription.status === 'active') label = paidActive ? 'Active' : 'Expired';
  else if (subscription.status === 'trialing' && !trialActive) label = 'Trial ended';
  else if (subscription.status === 'past_due') label = 'Payment due';
  else if (subscription.status === 'cancelled') label = 'Cancelled';

  return {
    hasAccess,
    trialActive: Boolean(trialActive),
    trialDaysLeft,
    periodDaysLeft,
    daysLeft: trialActive ? trialDaysLeft : periodDaysLeft,
    label,
  };
}

export function serializeSchool(school) {
  if (!school) return null;
  const raw = school.toObject ? school.toObject() : school;
  const trialDurationDays =
    raw.subscription?.startedAt && raw.subscription?.trialEndsAt
      ? Math.max(
          1,
          daysBetween(raw.subscription.startedAt, raw.subscription.trialEndsAt)
        )
      : TRIAL_DAYS;
  const subscription = {
    plan: raw.subscription?.plan || 'growth',
    status: raw.subscription?.status || 'trialing',
    trialEndsAt: raw.subscription?.trialEndsAt || null,
    trialDurationDays,
    trialTerms: Math.max(1, Math.round(trialDurationDays / PLAN_PERIOD_DAYS.termly)),
    trialSessions: Math.max(
      1,
      Math.round(
        trialDurationDays / (PLAN_PERIOD_DAYS.termly * 3)
      )
    ),
    currentPeriodEnd: raw.subscription?.currentPeriodEnd || null,
    billingPeriod: raw.subscription?.billingPeriod || 'termly',
    startedAt: raw.subscription?.startedAt || null,
    lastPaymentAt: raw.subscription?.lastPaymentAt || null,
    ...subscriptionState(raw.subscription || {}),
  };

  return {
    id: raw._id?.toString(),
    name: raw.name,
    slug: raw.slug,
    type: raw.type,
    email: raw.email,
    phone: raw.phone,
    address: raw.address,
    motto: raw.motto,
    logoUrl: raw.logoUrl,
    status: raw.status,
    settings: {
      gradingScale: raw.settings?.gradingScale || [],
      ca1Max: raw.settings?.ca1Max ?? 20,
      ca2Max: raw.settings?.ca2Max ?? 20,
      examMax: raw.settings?.examMax ?? 60,
      attendanceDays: raw.settings?.attendanceDays || [1, 2, 3, 4, 5],
      currency: raw.settings?.currency || 'NGN',
      timezone: raw.settings?.timezone || 'Africa/Lagos',
    },
    subscription,
  };
}
