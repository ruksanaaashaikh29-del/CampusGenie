import type { RequestHandler } from 'express';
import { Router } from 'express';
import { createSessionController } from '../controllers/sessionController.js';
import { createRequireSessionMiddleware } from '../middleware/requireSession.js';
import { validateRequest } from '../middleware/validateRequest.js';
import type { SessionManager } from '../services/session/sessionManager.js';
import { createDemoSessionBodySchema } from '../validators/sessionValidators.js';

export interface SessionRouterOptions {
  authRateLimiter?: RequestHandler;
}

export function createSessionRouter(
  sessionManager: SessionManager,
  options: SessionRouterOptions = {},
): Router {
  const router = Router();
  const controller = createSessionController(sessionManager);
  const requireSession = createRequireSessionMiddleware(sessionManager);

  const createHandlers: RequestHandler[] = [];
  if (options.authRateLimiter) {
    createHandlers.push(options.authRateLimiter);
  }
  createHandlers.push(
    validateRequest({ body: createDemoSessionBodySchema }),
    controller.createSession,
  );

  router.post('/auth/session', ...createHandlers);
  router.get('/auth/session', requireSession, controller.getSession);
  router.delete('/auth/session', requireSession, controller.deleteSession);

  return router;
}
