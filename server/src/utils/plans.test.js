import assert from 'node:assert/strict';
import test from 'node:test';
import { PLANS, PLAN_PERIOD_DAYS, TRIAL_DAYS, TRIAL_SESSIONS, TRIAL_TERMS } from './plans.js';

test('the free trial is one full session of three terms (270 days)', () => {
  assert.equal(TRIAL_SESSIONS, 1);
  assert.equal(TRIAL_TERMS, 3);
  assert.equal(TRIAL_DAYS, 270);
});

test('termly and yearly access periods stay fixed', () => {
  assert.deepEqual(PLAN_PERIOD_DAYS, { termly: 90, yearly: 365 });
});

test('Growth plan uses the configured NGN termly and yearly prices', () => {
  assert.deepEqual(PLANS.growth.prices, { termly: 7500, yearly: 20250 });
});

test('Scale plan uses the configured NGN termly and yearly prices', () => {
  assert.deepEqual(PLANS.scale.prices, { termly: 15000, yearly: 40500 });
});
