import { School, SubscriptionPayment } from '../models/index.js';
import { ApiError } from '../utils/api.js';
import { addDays } from '../utils/dates.js';
import { PLAN_PERIOD_DAYS } from '../utils/plans.js';

/**
 * Activate or extend a school subscription after a verified payment.
 * Extending from the current period end means schools never lose already-paid time.
 */
export async function fulfilSubscriptionPayment({
  reference,
  channel = '',
}) {
  let payment = await SubscriptionPayment.findOne({ reference });
  if (!payment) throw new ApiError(404, 'Payment reference not found.');
  if (payment.gateway !== 'paystack') {
    throw new ApiError(400, 'Only verified Paystack payments can activate subscriptions.');
  }

  if (payment.status === 'success') {
    return { payment, alreadyProcessed: true };
  }

  const school = await School.findById(payment.school);
  if (!school) throw new ApiError(404, 'School account not found.');

  const now = new Date();
  if (!payment.fulfillmentPeriodEnd) {
    const currentEnd = school.subscription?.currentPeriodEnd
      ? new Date(school.subscription.currentPeriodEnd)
      : null;
    const base = currentEnd && currentEnd > now ? currentEnd : now;
    const fulfillmentPeriodEnd = addDays(
      base,
      PLAN_PERIOD_DAYS[payment.billingPeriod] || 90
    );
    payment =
      (await SubscriptionPayment.findOneAndUpdate(
        {
          _id: payment._id,
          status: { $ne: 'success' },
          fulfillmentPeriodEnd: { $exists: false },
        },
        { $set: { fulfillmentPeriodEnd } },
        { new: true }
      )) || (await SubscriptionPayment.findById(payment._id));
  }

  if (!payment?.fulfillmentPeriodEnd) {
    throw new ApiError(409, 'Payment activation is already being processed. Try again shortly.');
  }
  if (payment.status === 'success') {
    return { payment, school: await School.findById(payment.school), alreadyProcessed: true };
  }

  const paymentPeriodEnd = new Date(payment.fulfillmentPeriodEnd);
  const schoolUpdate = {
    'subscription.plan': payment.plan,
    'subscription.status': 'active',
    'subscription.billingPeriod': payment.billingPeriod,
    'subscription.currentPeriodEnd': paymentPeriodEnd,
    'subscription.lastPaymentAt': payment.paidAt || now,
  };
  if (!school.subscription?.startedAt) {
    schoolUpdate['subscription.startedAt'] = now;
  }

  await School.updateOne(
    {
      _id: school._id,
      $or: [
        { 'subscription.currentPeriodEnd': { $exists: false } },
        { 'subscription.currentPeriodEnd': { $lte: paymentPeriodEnd } },
      ],
    },
    { $set: schoolUpdate }
  );

  payment.status = 'success';
  payment.paidAt = payment.paidAt || now;
  payment.gateway = 'paystack';
  payment.channel = channel || payment.channel || '';
  await payment.save();

  return {
    payment,
    school: await School.findById(school._id),
    alreadyProcessed: false,
  };
}
