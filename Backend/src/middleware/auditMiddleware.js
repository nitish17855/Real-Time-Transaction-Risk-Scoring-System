import db from '../config/db.js';
import { auditLogs } from '../db/schema.js';
import { logger } from '../config/logger.js';

export const auditLoggerMiddleware = (req, res, next) => {
  // Skip audit logging for stress test execution and polling to prevent DB bloat
  if (req.originalUrl && (req.originalUrl.includes('/stress-test/evaluate') || req.originalUrl.includes('/stress-test/status'))) {
    return next();
  }

  const originalSend = res.send;
  let responseBody;

  res.send = function (body) {
    responseBody = body;
    return originalSend.apply(res, arguments);
  };

  res.on('finish', async () => {
    try {
      const userId = req.user?.id || null;
      const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
      const endpoint = `${req.method} ${req.originalUrl}`;

      // Mask sensitive passwords in request audit logs
      const sanitizedRequestBody = req.body ? { ...req.body } : {};
      if (sanitizedRequestBody.password) {
        sanitizedRequestBody.password = '***MASKED***';
      }

      await db.insert(auditLogs).values({
        userId,
        ipAddress: String(ipAddress).substring(0, 45),
        endpoint: String(endpoint).substring(0, 255),
        requestBody: JSON.stringify(sanitizedRequestBody),
        responseBody: typeof responseBody === 'string' ? responseBody : JSON.stringify(responseBody || {}),
        statusCode: res.statusCode,
      });
    } catch (err) {
      logger.error('Failed to save audit log:', { error: err.message });
    }
  });

  next();
};
