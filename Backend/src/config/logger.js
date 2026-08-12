export function sanitizeLogData(obj) {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeLogData);
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();

    if (
      lowerKey.includes('password') ||
      lowerKey.includes('secret') ||
      lowerKey.includes('token') ||
      lowerKey.includes('authorization') ||
      lowerKey.includes('jwt')
    ) {
      sanitized[key] = '***MASKED***';
    } else if (
      (lowerKey.includes('accountnumber') || lowerKey.includes('account_number')) &&
      typeof value === 'string' &&
      value.length > 4
    ) {
      sanitized[key] = `XXXXXX${value.slice(-4)}`;
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeLogData(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

function formatLog(level, category, message, meta = {}) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    level,
    category,
    message,
    ...(meta.requestId ? { requestId: meta.requestId } : {}),
    ...(meta.transactionRef ? { transactionRef: meta.transactionRef } : {}),
    ...(meta.userId ? { userId: meta.userId } : {}),
    meta: sanitizeLogData(meta),
  };
  return JSON.stringify(logEntry);
}

export const logger = {
  info: (msg, meta = {}) => {
    console.log(formatLog('INFO', 'App', msg, meta));
  },
  warn: (msg, meta = {}) => {
    console.warn(formatLog('WARN', 'App', msg, meta));
  },
  error: (msg, meta = {}) => {
    console.error(formatLog('ERROR', 'Error', msg, meta));
  },
  debug: (msg, meta = {}) => {
    if (process.env.NODE_ENV !== 'production') {
      console.log(formatLog('DEBUG', 'App', msg, meta));
    }
  },
  audit: (msg, meta = {}) => {
    console.log(formatLog('INFO', 'Audit', msg, meta));
  },
  performance: (msg, meta = {}) => {
    console.log(formatLog('INFO', 'Performance', msg, meta));
  },
};
