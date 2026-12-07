import { ZodError } from 'zod';
import { ApiError } from '../utils/api.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error, req, res, _next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Something went wrong.';
  let code = Array.isArray(error.details) ? undefined : error.details?.code;
  let errors = Array.isArray(error.details) ? error.details : undefined;

  if (error instanceof ZodError) {
    statusCode = 422;
    message = 'Please check the highlighted fields and try again.';
    code = 'VALIDATION_ERROR';
    errors = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (error.name === 'ValidationError' && error.errors) {
    statusCode = 422;
    message = 'Some fields are invalid.';
    code = 'VALIDATION_ERROR';
    errors = Object.values(error.errors).map((issue) => ({
      field: issue.path,
      message: issue.message,
    }));
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${error.path || 'value'}.`;
  } else if (error.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(error.keyValue || {});
    message = fields.length
      ? `A record with this ${fields.join(', ')} already exists.`
      : 'A duplicate record already exists.';
    code = 'DUPLICATE';
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body.';
  } else if (error.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request is too large.';
  }

  if (statusCode >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}`, error);
    if (process.env.NODE_ENV === 'production') {
      message = 'Something went wrong. Please try again.';
      errors = undefined;
    }
  }

  res.status(statusCode).json({
    message,
    ...(code ? { code } : {}),
    ...(errors ? { errors } : {}),
    ...(process.env.NODE_ENV !== 'production' && statusCode >= 500 && error.stack
      ? { stack: error.stack }
      : {}),
  });
}
