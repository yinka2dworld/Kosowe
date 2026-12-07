import crypto from 'node:crypto';
import { z } from 'zod';
import env from '../config/env.js';
import { School, SubscriptionPayment } from '../models/index.js';
import { ApiError, asyncHandler } from '../utils/api.js';
import { fulfilSubscriptionPayment } from '../services/billing.service.js';
import { PLANS, PLAN_PERIOD_DAYS, getPlan } from '../utils/plans.js';
import {
  assertSuccessfulTransaction,
  initializeTransaction,
  paystackConfigured,
  paystackMode,
  verifyTransaction,
  verifyWebhookSignature,
} from '../utils/paystack.js';
import { serializeSchool } from '../utils/subscription.js';

const checkoutSchema = z.object({
  plan: z.enum(['growth', 'scale']),
  billingPeriod: z.enum(['termly', 'yearly']),
});

const referenceSchema = z.object({
  reference: z.string().trim().regex(/^[A-Za-z0-9_-]{3,120}$/),
});

function makeReference() {
  return `KOS-SUB-${Date.now()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

export const getBilling = asyncHandler(async (req, res) => {
  const [history, payments] = await Promise.all([
    SubscriptionPayment.find({ school: req.user.school })
      .select('-metadata')
      .sort({ createdAt: -1 })
      .limit(24),
    SubscriptionPayment.countDocuments({ school: req.user.school, status: 'success' }),
  ]);

  res.json({
    school: serializeSchool(req.school),
    plans: Object.values(PLANS),
    periods: PLAN_PERIOD_DAYS,
    paystackConfigured: paystackConfigured(),
    paystackMode: paystackMode(),
    paymentProvider: 'paystack',
    history,
    successfulPayments: payments,
  });
});

export const checkout = asyncHandler(async (req, res) => {
  if (!paystackConfigured()) {
    throw new ApiError(
      503,
      'Subscription payments are temporarily unavailable. Paystack is not configured.'
    );
  }

  const data = checkoutSchema.parse(req.body);
  const plan = getPlan(data.plan);
  if (!plan) throw new ApiError(400, 'Unknown plan.');

  const amount = plan.prices[data.billingPeriod];
  if (!amount) throw new ApiError(400, 'Unknown billing period.');

  const reference = makeReference();
  const payment = await SubscriptionPayment.create({
    school: req.user.school,
    reference,
    plan: data.plan,
    billingPeriod: data.billingPeriod,
    amount,
    status: 'pending',
    gateway: 'paystack',
    initiatedBy: req.user._id,
  });

  let transaction;
  try {
    transaction = await initializeTransaction({
      email: req.user.email,
      amount,
      reference,
      callbackUrl: new URL(
        '/billing/verify',
        env.clientUrl.split(',')[0].trim()
      ).toString(),
      metadata: {
        type: 'subscription',
        paymentId: payment._id.toString(),
        schoolId: String(req.user.school),
        plan: data.plan,
        billingPeriod: data.billingPeriod,
      },
    });
  } catch (error) {
    payment.status = 'failed';
    await payment.save();
    throw error;
  }

  if (transaction.reference !== reference || !transaction.authorization_url) {
    payment.status = 'failed';
    await payment.save();
    throw new ApiError(502, 'Paystack did not return a valid checkout session.');
  }

  res.status(201).json({
    reference,
    amount,
    authorizationUrl: transaction.authorization_url,
    accessCode: transaction.access_code,
    plan: data.plan,
    billingPeriod: data.billingPeriod,
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const { reference } = referenceSchema.parse(req.body);
  const payment = await SubscriptionPayment.findOne({
    school: req.user.school,
    reference,
  }).select('-metadata');
  if (!payment) throw new ApiError(404, 'Payment not found.');

  if (payment.status === 'success') {
    return res.json({
      status: 'success',
      alreadyProcessed: true,
      payment,
      school: serializeSchool(await School.findById(req.user.school)),
      message: 'Payment already confirmed.',
    });
  }

  if (!paystackConfigured()) {
    throw new ApiError(503, 'Payment verification is unavailable. Paystack is not configured.');
  }

  const verified = await verifyTransaction(reference);
  assertSuccessfulTransaction(verified, { reference, amount: payment.amount });

  await fulfilSubscriptionPayment({
    reference,
    channel: verified.channel,
  });

  const [updatedPayment, school] = await Promise.all([
    SubscriptionPayment.findOne({ reference }).select('-metadata'),
    School.findById(req.user.school),
  ]);

  res.json({
    status: 'success',
    payment: updatedPayment,
    school: serializeSchool(school),
    message: 'Subscription activated.',
  });
});

/** Paystack webhook. Raw request body is parsed in app.js before JSON middleware. */
export const webhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-paystack-signature');
  if (!verifyWebhookSignature(req.body, signature)) {
    return res.status(401).json({ message: 'Invalid webhook signature.' });
  }

  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).json({ message: 'Invalid webhook payload.' });
  }

  if (event.event !== 'charge.success') {
    return res.status(200).json({ received: true, ignored: true });
  }

  const reference = event.data?.reference;
  if (!reference) return res.status(200).json({ received: true });

  const payment = await SubscriptionPayment.findOne({ reference, gateway: 'paystack' });
  if (!payment || payment.status === 'success') {
    return res.status(200).json({ received: true });
  }

  const verified = await verifyTransaction(reference);
  try {
    assertSuccessfulTransaction(verified, { reference, amount: payment.amount });
  } catch (error) {
    if (error.statusCode === 400 || error.statusCode === 402) {
      console.warn(`[paystack] transaction validation failed for ${reference}: ${error.message}`);
      return res.status(200).json({ received: true, ignored: true });
    }
    throw error;
  }

  await fulfilSubscriptionPayment({
    reference,
    channel: verified.channel,
  });

  return res.status(200).json({ received: true });
});
