import type { NextFunction, Request, Response } from 'express';
import type { SessionManager } from '../services/session/sessionManager.js';
import { UnauthorizedError } from '../utils/errors.js';

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }
  const parts = headerValue.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }
  return parts[1];
}

/**
 * Validates the opaque Bearer session token strictly on the server.
 * Never trusts client-supplied user IDs, roles, query params, or request bodies.
 */
export function createRequireSessionMiddleware(sessionManager: SessionManager) {
  return function requireSession(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const token = extractBearerToken(req.header('authorization'));
    if (!token) {
      next(new UnauthorizedError('Missing or malformed Authorization header'));
      return;
    }

    try {
      const session = sessionManager.validateSession(token);
      res.locals.session = session;
      res.locals.sessionToken = token;
      next();
    } catch (err) {
      next(err);
    }
  };
}
