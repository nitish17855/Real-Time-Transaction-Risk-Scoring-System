export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', title = 'Internal Server Error', detail = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.title = title;
    this.detail = detail || message;
  }
}

export class ValidationError extends AppError {
  constructor(message, errors = []) {
    super(message, 400, 'VALIDATION_ERROR', 'Request Payload Validation Failed');
    this.errors = errors;
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required. Missing or invalid Bearer token.') {
    super(message, 401, 'UNAUTHORIZED', 'Authentication Failed');
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Access denied. You do not have permission to access this resource.') {
    super(message, 403, 'FORBIDDEN', 'Access Forbidden');
  }
}

export class AccountNotFoundError extends AppError {
  constructor(message = 'Requested account does not exist.') {
    super(message, 404, 'ACCOUNT_NOT_FOUND', 'Account Not Found');
  }
}

export class AccountSuspendedError extends AppError {
  constructor(message = 'Account status is suspended or closed.') {
    super(message, 403, 'ACCOUNT_SUSPENDED', 'Account Operations Suspended');
  }
}

export class InsufficientBalanceError extends AppError {
  constructor(message = 'Available account balance is lower than the requested transaction amount.') {
    super(message, 400, 'INSUFFICIENT_BALANCE', 'Insufficient Balance');
  }
}

export class FraudRejectedError extends AppError {
  constructor(message = 'Transaction blocked due to high ML fraud risk score.', meta = {}) {
    super(message, 422, 'FRAUD_REJECTED', 'Transaction Blocked For Fraud Risk');
    this.meta = meta;
  }
}

export class ReviewRequiredError extends AppError {
  constructor(message = 'Transaction accepted and flagged for compliance review.', meta = {}) {
    super(message, 202, 'REVIEW_REQUIRED', 'Flagged For Manual Review');
    this.meta = meta;
  }
}

export class PredictionTimeoutError extends AppError {
  constructor(message = 'ML model prediction service timed out.') {
    super(message, 504, 'PREDICTION_TIMEOUT', 'ML Model Timeout');
  }
}

export { PredictionTimeoutError as InferenceTimeoutError };

export class PythonProcessCrashError extends AppError {
  constructor(message = 'Python ML inference worker is currently unavailable.') {
    super(message, 503, 'PYTHON_PROCESS_CRASHED', 'ML Worker Service Unavailable');
  }
}

export class MetadataMismatchError extends AppError {
  constructor(message = 'ML model feature metadata mismatch.') {
    super(message, 500, 'METADATA_MISMATCH', 'Model Metadata Incompatible');
  }
}

export class ModelLoadError extends AppError {
  constructor(message = 'Failed to load or initialize ML model.') {
    super(message, 500, 'MODEL_LOAD_ERROR', 'Model Initialization Error');
  }
}

export class InvalidFeatureError extends AppError {
  constructor(message = 'Feature vector validation failed.') {
    super(message, 400, 'INVALID_FEATURE_PAYLOAD', 'Invalid Feature Payload');
  }
}

export class VersionConflictError extends AppError {
  constructor(message = 'Concurrency version conflict detected during account update.') {
    super(message, 409, 'VERSION_CONFLICT', 'Concurrency Version Conflict');
  }
}

export class DatabaseRollbackError extends AppError {
  constructor(message = 'Database transaction failed and was rolled back.') {
    super(message, 500, 'DATABASE_ROLLBACK_ERROR', 'Database Transaction Error');
  }
}

export class InternalServerError extends AppError {
  constructor(message = 'An unexpected internal server error occurred.') {
    super(message, 500, 'INTERNAL_SERVER_ERROR', 'Internal Server Error');
  }
}
