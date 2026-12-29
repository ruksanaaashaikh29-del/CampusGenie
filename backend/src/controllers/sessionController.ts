import type { Request, Response } from 'express';
import type { SessionManager } from '../services/session/sessionManager.js';
import type { SessionPublicInfo } from '../types/session.js';
import type { CreateDemoSessionBody } from '../validators/sessionValidators.js';

function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string'
    ? res.locals.requestId
    : 'unknown';
}

export function createSessionController(sessionManager: SessionManager) {
  return {
    /**
     * Always creates a fresh session token, ignoring any existing Authorization header
     * to prevent session fixation.
     */
    createSession(_req: Request, res: Response): void {
      const validated = res.locals.validated as { body: CreateDemoSessionBody };
      const created = sessionManager.createSession(validated.body);

      res.status(201).json({
        status: 'ok',
        session: created.session,
        sessionToken: created.sessionToken,
        tokenType: created.tokenType,
        requestId: getRequestId(res),
      });
    },

    getSession(_req: Request, res: Response): void {
      const session = res.locals.session as SessionPublicInfo;
      res.status(200).json({
        status: 'ok',
        session,
        requestId: getRequestId(res),
      });
    },

    deleteSession(_req: Request, res: Response): void {
      const token = res.locals.sessionToken as string;
      sessionManager.revokeSession(token);

      res.status(200).json({
        status: 'ok',
        message: 'Temporary session ended and session data cleared',
        requestId: getRequestId(res),
      });
    },
  };
}
