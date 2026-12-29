import type { RequestHandler } from 'express';
import { Router } from 'express';
import type { AppConfig } from '../config/env.js';
import type { EventRepository } from '../repositories/interfaces/EventRepository.js';
import type { StudyPlanRepository } from '../repositories/interfaces/StudyPlanRepository.js';
import type { LlmProvider } from '../services/ai/llmProvider.js';
import type { PrivateKnowledgeBaseService } from '../services/knowledgeBase/privateKnowledgeBaseService.js';
import type { RagOrchestrator } from '../services/rag/ragOrchestrator.js';
import type { HybridRetriever } from '../services/retrieval/interfaces.js';
import type { ConversationManager } from '../services/session/conversationManager.js';
import type { SessionManager } from '../services/session/sessionManager.js';
import { createChatRouter } from './chatRoutes.js';
import { createHealthRouter } from './healthRoutes.js';
import { createKbRouter } from './kbRoutes.js';
import { createRagPipelineRouter } from './ragPipelineRoutes.js';
import { createSessionRouter } from './sessionRoutes.js';
import { createStage07Router } from './stage07Routes.js';

export interface ApiRouterDependencies {
  sessionManager: SessionManager;
  conversationManager: ConversationManager;
  ragOrchestrator: RagOrchestrator;
  eventRepository: EventRepository;
  studyPlanRepository: StudyPlanRepository;
  llmProvider: LlmProvider;
  retriever: HybridRetriever;
  privateKbService?: PrivateKnowledgeBaseService;
  authRateLimiter?: RequestHandler;
  chatRateLimiter?: RequestHandler;
}

export function createApiRouter(
  config: AppConfig,
  deps: ApiRouterDependencies,
): Router {
  const router = Router();
  router.use(createHealthRouter(config));
  router.use(
    createSessionRouter(deps.sessionManager, {
      authRateLimiter: deps.authRateLimiter,
    }),
  );
  router.use(
    createChatRouter({
      sessionManager: deps.sessionManager,
      conversationManager: deps.conversationManager,
      ragOrchestrator: deps.ragOrchestrator,
      chatRateLimiter: deps.chatRateLimiter,
    }),
  );
  router.use(
    createStage07Router({
      sessionManager: deps.sessionManager,
      eventRepository: deps.eventRepository,
      studyPlanRepository: deps.studyPlanRepository,
      llmProvider: deps.llmProvider,
      retriever: deps.retriever,
      chatRateLimiter: deps.chatRateLimiter,
    }),
  );
  if (deps.privateKbService) {
    router.use(
      createKbRouter({
        sessionManager: deps.sessionManager,
        privateKbService: deps.privateKbService,
        chatRateLimiter: deps.chatRateLimiter,
      }),
    );
  }
  router.use(
    createRagPipelineRouter({
      sessionManager: deps.sessionManager,
      retriever: deps.retriever,
      privateKbService: deps.privateKbService,
      chatRateLimiter: deps.chatRateLimiter,
    }),
  );
  return router;
}
