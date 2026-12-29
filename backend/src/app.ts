import express, { type Express } from 'express';
import type { AppConfig } from './config/env.js';
import { createCorsMiddleware } from './middleware/cors.js';
import {
  createErrorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';
import { createRateLimiter } from './middleware/rateLimiter.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { createRequestLoggerMiddleware } from './middleware/requestLogger.js';
import { securityHeadersMiddleware } from './middleware/securityHeaders.js';
import type { EventRepository } from './repositories/interfaces/EventRepository.js';
import type { StudyPlanRepository } from './repositories/interfaces/StudyPlanRepository.js';
import { MockChunkRepository } from './repositories/mock/MockChunkRepository.js';
import { MockDocumentRepository } from './repositories/mock/MockDocumentRepository.js';
import { MockEventRepository } from './repositories/mock/MockEventRepository.js';
import { MockStudyPlanRepository } from './repositories/mock/MockStudyPlanRepository.js';
import { STAGE07_DEMO_EVENTS } from './repositories/mock/fixtures/stage07Events.js';
import {
  SupabaseEventRepository,
  SupabaseRestClient,
  SupabaseStudyPlanRepository,
} from './repositories/supabase/index.js';
import { createApiRouter } from './routes/index.js';
import {
  GeminiEmbeddingProvider,
  GeminiProvider,
  GeminiSummarisationProvider,
  type LlmProvider,
} from './services/ai/index.js';
import { SecurityAuditLogger } from './services/guardrails/securityAuditLogger.js';
import {
  PrivateKnowledgeBaseService,
  ingestKnowledgeBase,
} from './services/knowledgeBase/index.js';
import {
  HybridRetrievalService,
  SupabaseHybridRetriever,
  type HybridRetriever,
} from './services/retrieval/index.js';
import { RagOrchestrator } from './services/rag/ragOrchestrator.js';
import { ContextManager } from './services/session/contextManager.js';
import { ConversationManager } from './services/session/conversationManager.js';
import { SessionManager } from './services/session/sessionManager.js';
import type { SummarisationProvider } from './services/session/summarisation/SummarisationProvider.js';
import { TokenBudgetManager } from './services/session/tokenBudgetManager.js';
import type { ChunkMetadata } from './types/knowledgeBase.js';
import type { RetrievalQuery, RetrievalResponse } from './types/retrieval.js';
import { createLogger, type Logger } from './utils/logger.js';

export interface CreateAppOptions {
  logger?: Logger;
  auditLogger?: SecurityAuditLogger;
  sessionManager?: SessionManager;
  conversationManager?: ConversationManager;
  eventRepository?: EventRepository;
  studyPlanRepository?: StudyPlanRepository;
  retriever?: HybridRetriever;
  llmProvider?: LlmProvider;
  summarisationProvider?: SummarisationProvider;
  ragOrchestrator?: RagOrchestrator;
  privateKbService?: PrivateKnowledgeBaseService;
  /**
   * When false, unknown non-API routes fall through (used only by Vite dev middleware).
   * Unknown /api/* routes always return a structured 404 JSON response.
   */
  handleNonApiNotFound?: boolean;
}

function createLazyMockHybridRetriever(): HybridRetriever {
  const documentRepository = new MockDocumentRepository([]);
  const chunkRepository = new MockChunkRepository([]);
  const chunkMetadata = new Map<string, ChunkMetadata>();
  const service = new HybridRetrievalService({
    documentRepository,
    chunkRepository,
    chunkMetadata,
  });

  let initPromise: Promise<void> | null = null;
  const ensureIngested = async (): Promise<void> => {
    if (!initPromise) {
      initPromise = ingestKnowledgeBase({
        documentRepository,
        chunkRepository,
        chunkMetadataStore: chunkMetadata,
      }).then(() => undefined);
    }
    await initPromise;
  };

  return {
    async retrieve(request: RetrievalQuery): Promise<RetrievalResponse> {
      await ensureIngested();
      return service.retrieve(request);
    },
  };
}

export function createApp(
  config: AppConfig,
  options: CreateAppOptions = {},
): Express {
  const logger = options.logger ?? createLogger(config.logLevel);
  const auditLogger =
    options.auditLogger ?? new SecurityAuditLogger({ logger });
  const handleNonApiNotFound = options.handleNonApiNotFound ?? true;

  const conversationManager =
    options.conversationManager ?? new ConversationManager(config.conversation);
  const supabaseConfigured = Boolean(
    config.supabase.url && config.supabase.serviceRoleKey,
  );
  const useSupabaseHybrid = Boolean(supabaseConfigured && config.gemini.apiKey);

  const supabaseClient =
    supabaseConfigured && config.supabase.url && config.supabase.serviceRoleKey
      ? new SupabaseRestClient({
          url: config.supabase.url,
          serviceRoleKey: config.supabase.serviceRoleKey,
          requestTimeoutMs: config.supabase.requestTimeoutMs,
        })
      : null;

  const eventRepository: EventRepository =
    options.eventRepository ??
    (supabaseClient
      ? new SupabaseEventRepository(supabaseClient)
      : new MockEventRepository(STAGE07_DEMO_EVENTS));
  const studyPlanRepository: StudyPlanRepository =
    options.studyPlanRepository ??
    (supabaseClient
      ? new SupabaseStudyPlanRepository(supabaseClient)
      : new MockStudyPlanRepository());
  const tokenBudgetManager = new TokenBudgetManager(config.tokenBudget);
  const contextManager = new ContextManager(tokenBudgetManager);
  const privateKbService =
    options.privateKbService ?? new PrivateKnowledgeBaseService();
  const sessionManager =
    options.sessionManager ??
    new SessionManager(config.session, {
      getConversationCount: (sessionRef) =>
        conversationManager.countBySession(sessionRef),
      onSessionInvalidated: (sessionRef) => {
        conversationManager.deleteConversationsBySession(sessionRef);
        privateKbService.clearSession(sessionRef);
        void studyPlanRepository.deletePlansBySession(sessionRef).catch(() => {
          logger.warn(
            'Failed to delete temporary study plans on session expiry',
          );
        });
        auditLogger.record(
          'session_revoked',
          'Session invalidated and temporary state cleared',
        );
      },
    });

  const retriever: HybridRetriever =
    options.retriever ??
    (useSupabaseHybrid && supabaseClient
      ? new SupabaseHybridRetriever({
          client: supabaseClient,
          embeddingProvider: new GeminiEmbeddingProvider({
            config: config.gemini,
          }),
        })
      : createLazyMockHybridRetriever());
  const llmProvider =
    options.llmProvider ?? new GeminiProvider({ config: config.gemini });
  const summarisationProvider =
    options.summarisationProvider ??
    new GeminiSummarisationProvider(llmProvider);
  const ragOrchestrator =
    options.ragOrchestrator ??
    new RagOrchestrator({
      retriever,
      llmProvider,
      summarisationProvider,
      conversationManager,
      contextManager,
      tokenBudgetManager,
      privateKbService,
      auditLogger,
      maxMessageChars: config.conversation.maxMessageChars,
      retrievalMode: useSupabaseHybrid ? 'supabase_hybrid' : 'hybrid_mock',
    });

  const apiRateLimiter = createRateLimiter({
    windowMs: config.rateLimit.windowMs,
    maxRequests: config.rateLimit.maxRequests,
    scope: 'api',
    skipPaths: ['/health'],
    auditLogger,
  });

  const authRateLimiter = createRateLimiter({
    windowMs: config.rateLimit.windowMs,
    maxRequests: config.rateLimit.authMaxRequests,
    scope: 'auth',
    auditLogger,
  });

  const chatRateLimiter = createRateLimiter({
    windowMs: config.rateLimit.windowMs,
    maxRequests: config.rateLimit.chatMaxRequests,
    scope: 'chat',
    auditLogger,
  });

  const app = express();

  app.disable('x-powered-by');
  if (config.nodeEnv === 'production') {
    app.set('trust proxy', 1);
  }
  app.use(requestIdMiddleware);
  app.use(createRequestLoggerMiddleware(logger));

  // Apply API security headers, CORS allowlist, rate limiting, and body limits strictly on /api.
  app.use('/api', securityHeadersMiddleware);
  app.use('/api', createCorsMiddleware(config.corsAllowedOrigins));
  app.use('/api', apiRateLimiter);
  // Allow larger base64 payloads strictly on validated media endpoints while keeping the rest at REQUEST_BODY_LIMIT.
  app.use('/api/upload/notice', express.json({ limit: '8mb' }));
  app.use('/api/voice/transcribe', express.json({ limit: '8mb' }));
  app.use('/api/kb/documents', express.json({ limit: '4mb' }));
  app.use('/api', express.json({ limit: config.requestBodyLimit }));
  app.use(
    '/api',
    express.urlencoded({ extended: false, limit: config.requestBodyLimit }),
  );

  app.use(
    '/api',
    createApiRouter(config, {
      sessionManager,
      conversationManager,
      ragOrchestrator,
      eventRepository,
      studyPlanRepository,
      llmProvider,
      retriever,
      privateKbService,
      authRateLimiter,
      chatRateLimiter,
    }),
  );
  app.use('/api', notFoundHandler);

  if (handleNonApiNotFound) {
    app.use(notFoundHandler);
  }

  app.use(createErrorHandler(logger));

  return app;
}
