import type { NextFunction, Request, Response } from 'express';
import type { ApiErrorResponse } from '../types/api.js';
import { AppError, NotFoundError } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';

interface BodyParserError extends Error {
  status?: number;
  type?: string;
}

function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string'
    ? res.locals.requestId
    : 'unknown';
}

export function notFoundHandler(
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(new NotFoundError('API endpoint not found'));
}

export function createErrorHandler(logger: Logger) {
  return function errorHandler(
    err: unknown,
    req: Request,
    res: Response,
    _next: NextFunction,
  ): void {
    const requestId = getRequestId(res);
    const timestamp = new Date().toISOString();

    if (err instanceof AppError) {
      if (err.statusCode >= 500) {
        logger.error('app_error', {
          requestId,
          method: req.method,
          path: req.path,
          code: err.code,
          statusCode: err.statusCode,
        });
      }

      const payload: ApiErrorResponse = {
        status: 'error',
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
        requestId,
        timestamp,
      };
      res.status(err.statusCode).json(payload);
      return;
    }

    const parserErr = err as BodyParserError | undefined;
    if (parserErr?.type === 'entity.too.large' || parserErr?.status === 413) {
      const payload: ApiErrorResponse = {
        status: 'error',
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request body exceeds the allowed size limit',
        },
        requestId,
        timestamp,
      };
      res.status(413).json(payload);
      return;
    }

    if (
      parserErr?.type === 'entity.parse.failed' ||
      parserErr?.status === 400
    ) {
      const payload: ApiErrorResponse = {
        status: 'error',
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON',
        },
        requestId,
        timestamp,
      };
      res.status(400).json(payload);
      return;
    }

    logger.error('unhandled_error', {
      requestId,
      method: req.method,
      path: req.path,
      error: err instanceof Error ? err : { message: String(err) },
    });

    const payload: ApiErrorResponse = {
      status: 'error',
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
      requestId,
      timestamp,
    };
    res.status(500).json(payload);
  };
}
