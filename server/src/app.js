import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import env from './config/env.js';
import routes from './routes/index.js';
import { webhook } from './controllers/billing.controller.js';
import { auditLogger } from './middleware/audit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { ApiError } from './utils/api.js';
import { isDatabaseReady } from './config/db.js';

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = [
  env.clientUrl,
  ...(!env.isProd
    ? ['http://localhost:5173', 'http://localhost:8081', 'http://localhost:19006']
    : []),
]
  .filter(Boolean)
  .flatMap((value) => value.split(','))
  .map((value) => value.trim());

// During local development the web app may be opened through localhost or
// 127.0.0.1 (and Expo on any port). Production stays locked to CLIENT_URL.
const loopbackOrigin = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      // Native apps and server-to-server calls do not send a browser Origin.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      if (!env.isProd && loopbackOrigin.test(origin)) return callback(null, true);
      return callback(new ApiError(403, 'This origin is not allowed.'));
    },
  })
);

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.isProd ? 'combined' : 'dev'));
}

// Paystack webhooks need the raw body for signature verification.
// This route must be registered before express.json().
app.post(
  '/api/billing/webhook',
  rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false }),
  express.raw({ type: 'application/json', limit: '1mb' }),
  webhook
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isProd ? 1200 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Please slow down and try again.' },
});
app.use('/api', generalLimiter);

app.use(auditLogger);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'kosowe-api',
    company: 'RainIO Technologies Limited',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

app.get('/', (_req, res) => {
  res.json({
    name: 'Kosowe API',
    company: 'RainIO Technologies Limited',
    version: '1.0.0',
    docs: 'See README.md for the API overview.',
    health: '/api/health',
  });
});

app.use('/api', (req, res, next) => {
  if (isDatabaseReady()) return next();
  return res.status(503).json({
    message: 'Kosowe is starting up. Please retry in a few seconds.',
    company: 'RainIO Technologies Limited',
    code: 'DATABASE_UNAVAILABLE',
  });
});

app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
