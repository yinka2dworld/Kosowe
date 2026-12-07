import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays } from './dates.js';
import { subscriptionState } from './subscription.js';

const start = new Date('2026-01-01T00:00:00.000Z');
const trialEndsAt = addDays(start, 365);

test('a new 365-day trial is active on its first day', () => {
  const state = subscriptionState({ status: 'trialing', trialEndsAt }, start);

  assert.equal(state.hasAccess, true);
  assert.equal(state.trialActive, true);
  assert.equal(state.trialDaysLeft, 365);
});

test('a trial expires exactly at its 365-day end time', () => {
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
  const state = subscriptionState(
    { status: 'active', currentPeriodEnd: trialEndsAt },
    start
  );

  assert.equal(state.hasAccess, true);
  assert.equal(state.periodDaysLeft, 365);
});
