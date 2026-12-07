import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

const testCwd = mkdtempSync(path.join(tmpdir(), 'kosowe-env-test-'));
const envModuleUrl = new URL('./env.js', import.meta.url).href;
const productionEnv = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/kosowe-test',
  CLIENT_URL: 'https://kosowe.example',
  JWT_ACCESS_SECRET: 'a'.repeat(48),
  JWT_REFRESH_SECRET: 'b'.repeat(48),
  PAYSTACK_SECRET_KEY: 'sk_live_local_test',
  PAYSTACK_PUBLIC_KEY: 'pk_live_local_test',
  WEB_PUSH_PUBLIC_KEY: 'local-test-public',
  WEB_PUSH_PRIVATE_KEY: 'local-test-private',
  WEB_PUSH_SUBJECT: 'mailto:test@example.com',
};

function loadProductionConfig(overrides = {}) {
  const childEnv = { ...process.env, ...productionEnv, ...overrides };
  for (const key of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI', 'API_PUBLIC_URL']) {
    if (!(key in overrides)) delete childEnv[key];
  }
  return spawnSync(
    process.execPath,
    ['--input-type=module', '-e', `await import(${JSON.stringify(envModuleUrl)})`],
    { cwd: testCwd, env: childEnv, encoding: 'utf8' }
  );
}

after(() => rmSync(testCwd, { recursive: true, force: true }));

test('accepts a complete production environment with independent strong JWT secrets', () => {
  const result = loadProductionConfig();

  assert.equal(result.status, 0, result.stderr);
});

test('rejects non-HTTPS production client origins', () => {
  const result = loadProductionConfig({ CLIENT_URL: 'http://kosowe.example' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /CLIENT_URL must be a valid HTTPS origin/);
});

test('rejects short or reused production JWT secrets', () => {
  const shortSecret = loadProductionConfig({ JWT_ACCESS_SECRET: 'short' });
  const reusedSecret = loadProductionConfig({
    JWT_ACCESS_SECRET: 'same-secret-with-more-than-thirty-two-bytes',
    JWT_REFRESH_SECRET: 'same-secret-with-more-than-thirty-two-bytes',
  });

  assert.notEqual(shortSecret.status, 0);
  assert.match(shortSecret.stderr, /JWT_ACCESS_SECRET must be at least 32 bytes/);
  assert.notEqual(reusedSecret.status, 0);
  assert.match(reusedSecret.stderr, /JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different/);
});
