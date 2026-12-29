import type { RequestHandler } from 'express';
import { Router } from 'express';
import { createKbController } from '../controllers/kbController.js';
import { createRequireSessionMiddleware } from '../middleware/requireSession.js';
import { validateRequest } from '../middleware/validateRequest.js';
import type { PrivateKnowledgeBaseService } from '../services/knowledgeBase/privateKnowledgeBaseService.js';
import type { SessionManager } from '../services/session/sessionManager.js';
import {
  ingestKbDocumentBodySchema,
  kbDocumentIdParamSchema,
} from '../validators/kbValidators.js';

export interface KbRouterDependencies {
  sessionManager: SessionManager;
  privateKbService: PrivateKnowledgeBaseService;
  chatRateLimiter?: RequestHandler;
}

export function createKbRouter(deps: KbRouterDependencies): Router {
  const router = Router();
  const requireSession = createRequireSessionMiddleware(deps.sessionManager);
  const controller = createKbController(deps.privateKbService);

  const mutationGuard: RequestHandler[] = [requireSession];
  if (deps.chatRateLimiter) {
    mutationGuard.push(deps.chatRateLimiter);
  }

  router.get('/kb/documents', requireSession, controller.listDocuments);
  router.get('/kb/status', requireSession, controller.getStatus);
  router.post(
    '/kb/documents',
    ...mutationGuard,
    validateRequest({ body: ingestKbDocumentBodySchema }),
    controller.ingestDocument,
  );
  router.put(
    '/kb/documents/:documentId',
    ...mutationGuard,
    validateRequest({
      params: kbDocumentIdParamSchema,
      body: ingestKbDocumentBodySchema,
    }),
    controller.updateDocument,
  );
  router.delete(
    '/kb/documents/:documentId',
    requireSession,
    validateRequest({ params: kbDocumentIdParamSchema }),
    controller.removeDocument,
  );

  return router;
}
