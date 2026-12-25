import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays } from './dates.js';
import { serializeSchool, subscriptionState } from './subscription.js';

const start = new Date('2026-01-01T00:00:00.000Z');
const trialEndsAt = addDays(start, 270);

test('a new one-session (3-term, 270-day) trial is active on its first day', () => {
  const state = subscriptionState({ status: 'trialing', trialEndsAt }, start);

  assert.equal(state.hasAccess, true);
  assert.equal(state.trialActive, true);
  assert.equal(state.trialDaysLeft, 270);
});

test('a trial expires exactly at its 270-day end time', () => {
  const state = subscriptionState(
    { status: 'trialing', trialEndsAt },
    trialEndsAt
  );

  assert.equal(state.hasAccess, false);
  assert.equal(state.trialActive, false);
  assert.equal(state.trialDaysLeft, 0);
  assert.equal(state.label, 'Trial ended');
});

test('paid subscriptions expire at their current period end', () => {
  const state = subscriptionState(
    { status: 'active', currentPeriodEnd: start },
    start
  );

  assert.equal(state.hasAccess, false);
  assert.equal(state.label, 'Expired');
});

test('an active paid subscription remains accessible before its period end', () => {
  const yearlyEnd = addDays(start, 365);
  const state = subscriptionState(
    { status: 'active', currentPeriodEnd: yearlyEnd },
    start
  );

  assert.equal(state.hasAccess, true);
  assert.equal(state.periodDaysLeft, 365);
});

test('serialized schools expose the recorded trial duration, including legacy trials', () => {
  const legacyStart = new Date('2025-01-01T00:00:00.000Z');
  const legacyEnd = addDays(legacyStart, 365);
  const school = serializeSchool({
    _id: 'school-1',
    name: 'Legacy School',
    subscription: {
      plan: 'growth',
      status: 'trialing',
      startedAt: legacyStart,
      trialEndsAt: legacyEnd,
    },
  });

  assert.equal(school.subscription.trialDurationDays, 365);
  assert.equal(school.subscription.trialTerms, 4);
});

test('new schools receive one session of three terms free', () => {
  const freshStart = new Date('2026-01-01T00:00:00.000Z');
  const freshEnd = addDays(freshStart, 270);

  const school = serializeSchool({
    _id: 'school-2',
    name: 'New School',
    subscription: {
      plan: 'growth',
      status: 'trialing',
      startedAt: freshStart,
      trialEndsAt: freshEnd,
    },
  });

  assert.equal(school.subscription.trialDurationDays, 270);
  assert.equal(school.subscription.trialTerms, 3);
  assert.equal(school.subscription.trialSessions, 1);
});
