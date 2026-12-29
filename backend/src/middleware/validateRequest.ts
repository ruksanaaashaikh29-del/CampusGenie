import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ValidationError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Reusable Zod request validator for Stage 02+ API endpoints.
 */
export function validateRequest(schemas: ValidationSchemas) {
  return function validationMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const targets: Array<{
      key: keyof ValidationSchemas;
      schema: ZodType | undefined;
      value: unknown;
    }> = [
      { key: 'params', schema: schemas.params, value: req.params },
      { key: 'query', schema: schemas.query, value: req.query },
      { key: 'body', schema: schemas.body, value: req.body },
    ];

    const validated: Partial<Record<keyof ValidationSchemas, unknown>> = {};

    for (const target of targets) {
      if (!target.schema) {
        continue;
      }

      const result = target.schema.safeParse(target.value);
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          path: [target.key, ...issue.path].join('.'),
          message: issue.message,
        }));
        next(new ValidationError('Request validation failed', details));
        return;
      }
      validated[target.key] = result.data;
    }

    res.locals.validated = validated;
    next();
  };
}
