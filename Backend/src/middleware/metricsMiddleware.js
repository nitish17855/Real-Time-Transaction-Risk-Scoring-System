import { logger } from '../config/logger.js';

export const metricsMiddleware = (req, res, next) => {
  // Skip metrics logging for stress-test endpoints to prevent terminal bottlenecking
  if (req.originalUrl && req.originalUrl.includes('/stress-test/')) {
    return next();
  }

  const startTime = Date.now();

  res.on('finish', () => {
    const executionTimeMs = Date.now() - startTime;

    logger.performance('API Request Executed', {
      requestId: req.requestId || req.id,
      userId: req.user?.id || null,
      method: req.method,
      endpoint: req.originalUrl || req.url,
      statusCode: res.statusCode,
      executionTimeMs,
    });
  });

  next();
};
