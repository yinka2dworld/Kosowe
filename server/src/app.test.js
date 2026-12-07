import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { after, test } from 'node:test';

const clientOrigin = 'https://kosowe.example';
const require = createRequire(import.meta.url);
const { publicKey, privateKey } = require('web-push').generateVAPIDKeys();

Object.assign(process.env, {
  NODE_ENV: 'production',
  CLIENT_URL: clientOrigin,
  API_PUBLIC_URL: '',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  GOOGLE_REDIRECT_URI: '',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/kosowe-test',
  JWT_ACCESS_SECRET: 'local-integration-test-access-secret',
  JWT_REFRESH_SECRET: 'local-integration-test-refresh-secret',
  PAYSTACK_SECRET_KEY: 'sk_live_local_integration_test',
  PAYSTACK_PUBLIC_KEY: 'pk_live_local_integration_test',
  WEB_PUSH_PUBLIC_KEY: publicKey,
  WEB_PUSH_PRIVATE_KEY: privateKey,
  WEB_PUSH_SUBJECT: 'mailto:test@example.com',
});

const { default: app } = await import('./app.js');
const server = createServer(app);
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});

const origin = `http://127.0.0.1:${server.address().port}`;

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('production CORS allows the configured web origin and returns security headers', async () => {
  const response = await fetch(`${origin}/api/health`, {
    headers: { Origin: clientOrigin },
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), clientOrigin);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});

test('production CORS rejects unconfigured localhost origins', async () => {
  const response = await fetch(`${origin}/api/health`, {
    headers: { Origin: 'http://localhost:5173' },
  });

  assert.equal(response.status, 403);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('allowed browser preflight requests receive CORS permission headers', async () => {
  const response = await fetch(`${origin}/api/health`, {
    method: 'OPTIONS',
    headers: {
      Origin: clientOrigin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  });

  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), clientOrigin);
  assert.match(response.headers.get('access-control-allow-methods'), /POST/);
  assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
});

test('oversized JSON requests are rejected without exposing stack details', async () => {
  const response = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: {
      Origin: clientOrigin,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ payload: 'x'.repeat(1024 * 1024) }),
  });
  const body = await response.json();

  assert.equal(response.status, 413);
  assert.equal(body.message, 'Request is too large.');
  assert.equal('stack' in body, false);
});
