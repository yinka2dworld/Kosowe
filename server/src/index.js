import { createServer } from 'node:http';
import app from './app.js';
import env from './config/env.js';
import { connectDB } from './config/db.js';
import { initializeRealtime } from './realtime.js';

async function start() {
  const server = createServer(app);
  initializeRealtime(server);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(env.port, () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  console.log(
    `[api] Kosowe by RainIO Technologies Limited listening on http://localhost:${env.port} (${env.nodeEnv})`
  );

  await connectDB();
  console.log('[api] Kosowe is ready to accept API requests');

  const shutdown = async (signal) => {
    console.log(`[api] ${signal} received — shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('[api] failed to start:', error);
  process.exit(1);
});
