import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { MockStudyPlanRepository } from './repositories/mock/MockStudyPlanRepository.js';
import {
  SupabaseRestClient,
  SupabaseStudyPlanRepository,
} from './repositories/supabase/index.js';
import { ConversationManager } from './services/session/conversationManager.js';
import { SessionManager } from './services/session/sessionManager.js';
import { createLogger } from './utils/logger.js';

const config = loadConfig();
const logger = createLogger(config.logLevel);
const conversationManager = new ConversationManager(config.conversation);
const studyPlanRepository =
  config.supabase.url && config.supabase.serviceRoleKey
    ? new SupabaseStudyPlanRepository(
        new SupabaseRestClient({
          url: config.supabase.url,
          serviceRoleKey: config.supabase.serviceRoleKey,
          requestTimeoutMs: config.supabase.requestTimeoutMs,
        }),
      )
    : new MockStudyPlanRepository();
const sessionManager = new SessionManager(config.session, {
  getConversationCount: (sessionRef) =>
    conversationManager.countBySession(sessionRef),
  onSessionInvalidated: (sessionRef) => {
    conversationManager.deleteConversationsBySession(sessionRef);
    void studyPlanRepository.deletePlansBySession(sessionRef).catch(() => {
      logger.warn('Failed to delete temporary study plans on session expiry');
    });
  },
});
sessionManager.startCleanupTimer();

const app = createApp(config, {
  logger,
  sessionManager,
  conversationManager,
  studyPlanRepository,
  handleNonApiNotFound: true,
});

app.listen(config.port, '0.0.0.0', () => {
  logger.info('backend_server_started', {
    port: config.port,
    nodeEnv: config.nodeEnv,
    corsOriginCount: config.corsAllowedOrigins.length,
  });
});
