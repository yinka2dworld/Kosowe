import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSuccessfulTransaction } from './paystack.js';

const expected = { reference: 'KOS-SUB-123-ABCDEF', amount: 7500 };
const successfulTransaction = {
  reference: expected.reference,
  status: 'success',
  amount: 750000,
  currency: 'NGN',
};

test('accepts a successful NGN transaction with the expected reference and amount', () => {
  assert.doesNotThrow(() => assertSuccessfulTransaction(successfulTransaction, expected));
});

test('rejects transactions that have not succeeded', () => {
  assert.throws(
    () => assertSuccessfulTransaction({ ...successfulTransaction, status: 'abandoned' }, expected),
    { statusCode: 402 }
  );
});

test('rejects a mismatched payment reference', () => {
  assert.throws(
    () =>
      assertSuccessfulTransaction(
        { ...successfulTransaction, reference: 'KOS-SUB-OTHER' },
        expected
      ),
    /different payment reference/
  );
});

test('rejects a non-NGN payment', () => {
  assert.throws(
    () => assertSuccessfulTransaction({ ...successfulTransaction, currency: 'USD' }, expected),
    /currency does not match/
  );
});

test('rejects a payment with the wrong amount', () => {
  assert.throws(
    () => assertSuccessfulTransaction({ ...successfulTransaction, amount: 100 }, expected),
    /does not match the expected amount/
  );
});
