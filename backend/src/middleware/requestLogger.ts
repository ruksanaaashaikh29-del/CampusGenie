import type { NextFunction, Request, Response } from 'express';
import type { Logger } from '../utils/logger.js';

export function createRequestLoggerMiddleware(logger: Logger) {
  return function requestLoggerMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const startedAt = performance.now();

    res.on('finish', () => {
      const durationMs =
        Math.round((performance.now() - startedAt) * 100) / 100;
      const requestId =
        typeof res.locals.requestId === 'string'
          ? res.locals.requestId
          : undefined;

      logger.info('http_request_completed', {
        requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs,
      });
    });

    next();
  };
}
