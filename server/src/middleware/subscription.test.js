import assert from 'node:assert/strict';
import test from 'node:test';
import { subscriptionGuard } from './subscription.js';

test('expired schools cannot read their data', () => {
  let error;
  subscriptionGuard(
    {
      method: 'GET',
      user: { role: 'admin' },
      school: { subscription: { status: 'trialing', trialEndsAt: new Date(0) } },
    },
    {},
    (nextError) => {
      error = nextError;
    }
  );

  assert.equal(error?.statusCode, 402);
  assert.equal(error?.details?.code, 'SUBSCRIPTION_REQUIRED');
});

test('expired schools cannot make subscription-protected changes', () => {
  let error;
  subscriptionGuard(
    { method: 'POST', user: { role: 'admin' }, school: { subscription: { status: 'trialing' } } },
    {},
    (nextError) => {
      error = nextError;
    }
  );

  assert.equal(error?.statusCode, 402);
  assert.equal(error?.details?.code, 'SUBSCRIPTION_REQUIRED');
});

test('active trials can make subscription-protected changes', () => {
  let continued = false;
  subscriptionGuard(
    {
      method: 'POST',
      user: { role: 'admin' },
      school: {
        subscription: {
          status: 'trialing',
          trialEndsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      },
    },
    {},
    () => {
      continued = true;
    }
  );

  assert.equal(continued, true);
});

test('active subscriptions can read protected data', () => {
  let continued = false;
  subscriptionGuard(
    {
      method: 'GET',
      user: { role: 'admin' },
      school: {
        subscription: {
          status: 'active',
          currentPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      },
    },
    {},
    () => {
      continued = true;
    }
  );

  assert.equal(continued, true);
});

test('OPTIONS requests remain available for browser preflight', () => {
  let continued = false;
  subscriptionGuard({ method: 'OPTIONS' }, {}, () => {
    continued = true;
  });

  assert.equal(continued, true);
});

test('superadmins are not restricted by school subscriptions', () => {
  let continued = false;
  subscriptionGuard({ method: 'POST', user: { role: 'superadmin' } }, {}, () => {
    continued = true;
  });

  assert.equal(continued, true);
});
