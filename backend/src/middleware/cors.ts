import type { NextFunction, Request, Response } from 'express';
import { ForbiddenOriginError } from '../utils/errors.js';

function isSameOrigin(origin: string, req: Request): boolean {
  try {
    const originUrl = new URL(origin);
    const forwardedHost = req.header('x-forwarded-host')?.split(',')[0]?.trim();
    const requestHost = forwardedHost || req.header('host');
    if (!requestHost) {
      return false;
    }
    return originUrl.host === requestHost;
  } catch {
    return false;
  }
}

export function createCorsMiddleware(allowedOrigins: string[]) {
  const allowSet = new Set(allowedOrigins);

  return function corsMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const origin = req.header('origin');
    res.setHeader('Vary', 'Origin');

    // Non-browser requests omit Origin; allow them through.
    if (!origin) {
      next();
      return;
    }

    if (allowSet.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,X-Request-Id',
      );
      res.setHeader(
        'Access-Control-Expose-Headers',
        'X-Request-Id,Retry-After',
      );
      res.setHeader('Access-Control-Max-Age', '600');

      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }

      next();
      return;
    }

    // Same-origin requests (e.g. unified single-port dev mode) pass through
    // without granting cross-origin CORS headers.
    if (isSameOrigin(origin, req) && req.method !== 'OPTIONS') {
      next();
      return;
    }

    next(new ForbiddenOriginError());
  };
}
