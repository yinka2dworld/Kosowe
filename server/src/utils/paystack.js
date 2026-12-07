import crypto from 'node:crypto';
import env from '../config/env.js';
import { ApiError } from '../utils/api.js';

const PAYSTACK_BASE = 'https://api.paystack.co';

export const paystackConfigured = () =>
  Boolean(env.paystackSecretKey && env.paystackPublicKey);

export const paystackMode = () => (paystackConfigured() ? env.paystackKeyMode : null);

async function paystackRequest(path, { method = 'GET', body } = {}) {
  if (!paystackConfigured()) {
    throw new ApiError(503, 'Paystack is not fully configured on this server.');
  }

  let response;
  try {
    response = await fetch(`${PAYSTACK_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${env.paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    const reason = error.name === 'TimeoutError' ? 'The request timed out.' : error.message;
    throw new ApiError(502, `Could not reach Paystack. ${reason}`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(502, 'Paystack returned an invalid response.');
  }
  if (!response.ok || !payload?.status) {
    throw new ApiError(502, payload?.message || 'Paystack request failed.');
  }
  return payload.data;
}

export async function initializeTransaction({
  email,
  amount,
  reference,
  callbackUrl,
  metadata,
}) {
  return paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: {
      email,
      amount: Math.round(amount * 100), // Paystack expects kobo
      currency: 'NGN',
      reference,
      callback_url: callbackUrl,
      metadata,
    },
  });
}

export async function verifyTransaction(reference) {
  return paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
}

export function assertSuccessfulTransaction(transaction, { reference, amount }) {
  if (transaction?.status !== 'success') {
    throw new ApiError(
      402,
      `Payment was not successful (${transaction?.status || 'unknown'}).`
    );
  }
  if (transaction.reference !== reference) {
    throw new ApiError(400, 'Paystack returned a different payment reference.');
  }
  if (String(transaction.currency).toUpperCase() !== 'NGN') {
    throw new ApiError(400, 'Payment currency does not match Nigerian Naira.');
  }
  if (Number(transaction.amount) !== Math.round(amount * 100)) {
    throw new ApiError(400, 'Paid amount does not match the expected amount.');
  }
}

export function verifyWebhookSignature(rawBody, signature) {
  if (!env.paystackSecretKey || !Buffer.isBuffer(rawBody) || !signature) return false;
  const expected = crypto
    .createHmac('sha512', env.paystackSecretKey)
    .update(rawBody)
    .digest('hex');
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const signatureBuffer = Buffer.from(String(signature), 'utf8');
  if (expectedBuffer.length !== signatureBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
}
