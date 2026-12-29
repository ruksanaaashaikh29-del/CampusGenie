import type { RequestHandler } from 'express';
import { Router } from 'express';
import { createChatController } from '../controllers/chatController.js';
import { createRequireSessionMiddleware } from '../middleware/requireSession.js';
import { validateRequest } from '../middleware/validateRequest.js';
import type { RagOrchestrator } from '../services/rag/ragOrchestrator.js';
import type { ConversationManager } from '../services/session/conversationManager.js';
import type { SessionManager } from '../services/session/sessionManager.js';
import {
  chatRequestBodySchema,
  conversationIdParamSchema,
} from '../validators/chatValidators.js';

export interface ChatRouterDependencies {
  sessionManager: SessionManager;
  conversationManager: ConversationManager;
  ragOrchestrator: RagOrchestrator;
  chatRateLimiter?: RequestHandler;
}

export function createChatRouter(deps: ChatRouterDependencies): Router {
  const router = Router();
  const requireSession = createRequireSessionMiddleware(deps.sessionManager);
  const controller = createChatController(
    deps.ragOrchestrator,
    deps.conversationManager,
  );

  const postHandlers: RequestHandler[] = [requireSession];
  if (deps.chatRateLimiter) {
    postHandlers.push(deps.chatRateLimiter);
  }
  postHandlers.push(
    validateRequest({ body: chatRequestBodySchema }),
    controller.sendMessage,
  );

  router.post('/chat', ...postHandlers);
  router.get('/conversations', requireSession, controller.listConversations);
  router.get(
    '/conversations/:conversationId',
    requireSession,
    validateRequest({ params: conversationIdParamSchema }),
    controller.getConversation,
  );
  router.delete(
    '/conversations/:conversationId',
    requireSession,
    validateRequest({ params: conversationIdParamSchema }),
    controller.deleteConversation,
  );

  return router;
}
