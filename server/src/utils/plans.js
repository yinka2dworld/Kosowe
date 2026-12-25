/** A school session is made up of three terms. */
export const TERMS_PER_SESSION = 3;

/** Every new school gets one full academic session (3 terms) free. */
export const TRIAL_SESSIONS = 1;
export const TRIAL_TERMS = TERMS_PER_SESSION;
export const PLAN_PERIOD_DAYS = {
  termly: 90,
  yearly: 365,
};
export const TRIAL_DAYS = TRIAL_SESSIONS * TRIAL_TERMS * PLAN_PERIOD_DAYS.termly;

export const PLANS = {
  growth: {
    id: 'growth',
    name: 'Growth',
    tagline: 'For growing schools ready to run digitally.',
    studentLimit: 500,
    prices: { termly: 7500, yearly: 20250 },
    features: [
      'Up to 500 students',
      'Unlimited staff accounts',
      'Attendance, results & report cards',
      'Fees & invoice management',
      'Staff mobile app for daily tasks',
      'Announcements & school communication',
      'Email support',
    ],
    popular: true,
  },
  scale: {
    id: 'scale',
    name: 'Scale',
    tagline: 'For large schools and school groups.',
    studentLimit: null,
    prices: { termly: 15000, yearly: 40500 },
    features: [
      'Unlimited students',
      'Everything in Growth',
      'Priority onboarding & migration',
      'Advanced reporting',
      'Priority support & training',
    ],
    popular: false,
  },
};

export function getPlan(planId) {
  return PLANS[planId] || null;
}

export function planAmount(planId, billingPeriod) {
  const plan = getPlan(planId);
  if (!plan || !PLAN_PERIOD_DAYS[billingPeriod]) return null;
  return plan.prices[billingPeriod];
}
