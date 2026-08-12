import { AppError, ValidationError } from '../utils/errors.js';
import { logger } from '../config/logger.js';

export const errorHandler = (err, req, res, next) => {
  const requestId = req.requestId || req.id || 'unknown_request';

  // 1. Normalize error into AppError instance
  let appError = err;
  if (!(err instanceof AppError)) {
    logger.error('Unhandled internal error captured:', {
      requestId,
      message: err.message,
      stack: err.stack,
    });

    appError = new AppError(
      process.env.NODE_ENV === 'production'
        ? 'An unexpected internal server error occurred'
        : err.message || 'An unexpected error occurred',
      err.statusCode || 500,
      err.code || 'INTERNAL_SERVER_ERROR',
      'Internal Server Error',
      err.message
    );
  } else {
    logger.warn('Operational error handled:', {
      requestId,
      code: appError.code,
      message: appError.message,
      statusCode: appError.statusCode,
    });
  }

  const statusCode = appError.statusCode || 500;

  // 2. Standardized RFC 7807 & API Problem Details Error Response Format
  const errorResponse = {
    success: false,
    requestId,
    error: {
      code: appError.code,
      title: appError.title,
      detail: appError.detail || appError.message,
      ...(appError instanceof ValidationError && appError.errors ? { details: appError.errors } : {}),
      ...(appError.meta ? { meta: appError.meta } : {}),
    },
  };

  return res.status(statusCode).json(errorResponse);
};
