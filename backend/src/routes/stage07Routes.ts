import type { RequestHandler } from 'express';
import { Router } from 'express';
import { createStage07Controller } from '../controllers/stage07Controller.js';
import { createRequireSessionMiddleware } from '../middleware/requireSession.js';
import { validateRequest } from '../middleware/validateRequest.js';
import type { EventRepository } from '../repositories/interfaces/EventRepository.js';
import type { StudyPlanRepository } from '../repositories/interfaces/StudyPlanRepository.js';
import type { LlmProvider } from '../services/ai/llmProvider.js';
import type { HybridRetriever } from '../services/retrieval/interfaces.js';
import type { SessionManager } from '../services/session/sessionManager.js';
import {
  createStudyPlanBodySchema,
  eventIdParamSchema,
  eventListQuerySchema,
  noticeUploadBodySchema,
  studyPlanIdParamSchema,
  voiceTranscribeBodySchema,
} from '../validators/stage07Validators.js';

export interface Stage07RouterDeps {
  sessionManager: SessionManager;
  eventRepository: EventRepository;
  studyPlanRepository: StudyPlanRepository;
  llmProvider: LlmProvider;
  retriever: HybridRetriever;
  chatRateLimiter?: RequestHandler;
}

export function createStage07Router(deps: Stage07RouterDeps): Router {
  const router = Router();
  const requireSession = createRequireSessionMiddleware(deps.sessionManager);
  const controller = createStage07Controller({
    eventRepository: deps.eventRepository,
    studyPlanRepository: deps.studyPlanRepository,
    llmProvider: deps.llmProvider,
    retriever: deps.retriever,
  });

  const aiMiddlewares: RequestHandler[] = deps.chatRateLimiter
    ? [requireSession, deps.chatRateLimiter]
    : [requireSession];

  // Live Campus Events (mock repository backed until Stage 08 Supabase)
  router.get(
    '/events',
    requireSession,
    validateRequest({ query: eventListQuerySchema }),
    controller.listEvents,
  );
  router.get(
    '/events/:id',
    requireSession,
    validateRequest({ params: eventIdParamSchema }),
    controller.getEventById,
  );

  // AI Study Planner (session-scoped temporary records)
  router.get('/study-plans', requireSession, controller.listStudyPlans);
  router.post(
    '/study-plans',
    ...aiMiddlewares,
    validateRequest({ body: createStudyPlanBodySchema }),
    controller.createStudyPlan,
  );
  router.delete(
    '/study-plans/:planId',
    requireSession,
    validateRequest({ params: studyPlanIdParamSchema }),
    controller.deleteStudyPlan,
  );

  // Snap a Notice (transient untrusted image analysis)
  router.post(
    '/upload/notice',
    ...aiMiddlewares,
    validateRequest({ body: noticeUploadBodySchema }),
    controller.uploadNotice,
  );

  // Voice Input (transient audio transcription)
  router.post(
    '/voice/transcribe',
    ...aiMiddlewares,
    validateRequest({ body: voiceTranscribeBodySchema }),
    controller.transcribeVoice,
  );

  return router;
}
