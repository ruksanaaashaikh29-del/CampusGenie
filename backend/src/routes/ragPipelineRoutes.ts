import type { RequestHandler } from 'express';
import { Router } from 'express';
import { createRagPipelineController } from '../controllers/ragPipelineController.js';
import { createRequireSessionMiddleware } from '../middleware/requireSession.js';
import { validateRequest } from '../middleware/validateRequest.js';
import type { PrivateKnowledgeBaseService } from '../services/knowledgeBase/privateKnowledgeBaseService.js';
import type { HybridRetriever } from '../services/retrieval/interfaces.js';
import type { SessionManager } from '../services/session/sessionManager.js';
import {
  ragChunkBodySchema,
  ragDesignBodySchema,
  ragEvaluateBodySchema,
} from '../validators/ragPipelineValidators.js';

export interface RagPipelineRouterDependencies {
  sessionManager: SessionManager;
  retriever: HybridRetriever;
  privateKbService?: PrivateKnowledgeBaseService;
  chatRateLimiter?: RequestHandler;
}

export function createRagPipelineRouter(
  deps: RagPipelineRouterDependencies,
): Router {
  const router = Router();
  const requireSession = createRequireSessionMiddleware(deps.sessionManager);
  const controller = createRagPipelineController({
    retriever: deps.retriever,
    privateKbService: deps.privateKbService,
  });

  const guard: RequestHandler[] = [requireSession];
  if (deps.chatRateLimiter) {
    guard.push(deps.chatRateLimiter);
  }

  router.post(
    '/rag/pipeline/design',
    ...guard,
    validateRequest({ body: ragDesignBodySchema }),
    (req, res, next) => {
      void controller.design(req, res, next);
    },
  );

  router.post(
    '/rag/pipeline/chunk',
    ...guard,
    validateRequest({ body: ragChunkBodySchema }),
    (req, res, next) => {
      void controller.chunk(req, res, next);
    },
  );

  router.post(
    '/rag/pipeline/evaluate',
    ...guard,
    validateRequest({ body: ragEvaluateBodySchema }),
    (req, res, next) => {
      void controller.evaluate(req, res, next);
    },
  );

  return router;
}
