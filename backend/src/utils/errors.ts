export interface ErrorDetail {
  path: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Invalid request payload', details?: ErrorDetail[]) {
    super(400, 'VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Requested resource was not found') {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class ForbiddenOriginError extends AppError {
  constructor(message = 'Origin is not permitted by CORS policy') {
    super(403, 'CORS_ORIGIN_FORBIDDEN', message);
    this.name = 'ForbiddenOriginError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Valid demo session is required') {
    super(401, 'UNAUTHORIZED', message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access to the requested resource is forbidden') {
    super(403, 'FORBIDDEN', message);
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict detected') {
    super(409, 'CONFLICT', message);
    this.name = 'ConflictError';
  }
}

export class CapacityExceededError extends AppError {
  constructor(message = 'Temporary service capacity limit reached') {
    super(503, 'CAPACITY_EXCEEDED', message);
    this.name = 'CapacityExceededError';
  }
}

export class TooManyRequestsError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(
    retryAfterSeconds = 60,
    message = 'Too many requests. Please wait before trying again.',
  ) {
    super(429, 'RATE_LIMITED', message);
    this.name = 'TooManyRequestsError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class AiNotConfiguredError extends AppError {
  constructor(
    message = 'AI service is not configured on the backend. Please configure GEMINI_API_KEY in server secrets.',
  ) {
    super(503, 'AI_NOT_CONFIGURED', message);
    this.name = 'AiNotConfiguredError';
  }
}

export class AiRateLimitedError extends AppError {
  constructor(
    message = 'The AI service quota or rate limit was reached. Please wait and try again.',
  ) {
    super(429, 'AI_RATE_LIMITED', message);
    this.name = 'AiRateLimitedError';
  }
}

export class AiTimeoutError extends AppError {
  constructor(
    message = 'The AI service timed out while generating a response. Please try again.',
  ) {
    super(504, 'AI_TIMEOUT', message);
    this.name = 'AiTimeoutError';
  }
}

export class AiUpstreamError extends AppError {
  constructor(
    message = 'The AI service could not complete the request. Please try again later.',
  ) {
    super(502, 'AI_UPSTREAM_ERROR', message);
    this.name = 'AiUpstreamError';
  }
}
