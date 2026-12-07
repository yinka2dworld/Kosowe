import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertGoogleNonce,
  buildGoogleAuthorizationUrl,
} from './google.js';

test('Google authorization requests include the nonce and PKCE parameters', () => {
  const url = new URL(
    buildGoogleAuthorizationUrl({
      state: 'signed-state',
      redirectUri: 'http://localhost:5000/api/auth/google/callback',
      codeChallenge: 'challenge-value',
      nonce: 'random-nonce',
    })
  );

  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('nonce'), 'random-nonce');
  assert.equal(url.searchParams.get('state'), 'signed-state');
  assert.equal(url.searchParams.get('code_challenge'), 'challenge-value');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
});

test('Google ID token nonce must match the OAuth request', () => {
  assert.doesNotThrow(() => assertGoogleNonce({ nonce: 'expected' }, 'expected'));
  assert.throws(() => assertGoogleNonce({ nonce: 'other' }, 'expected'), {
    message: 'Google sign-in security check failed. Please try again.',
  });
  assert.throws(() => assertGoogleNonce({ nonce: 'expected' }, ''), {
    message: 'Google sign-in security check failed. Please try again.',
  });
});
