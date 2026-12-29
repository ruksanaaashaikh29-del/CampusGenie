import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApp } from './backend/src/app.js';
import { loadConfig } from './backend/src/config/env.js';
import { createErrorHandler } from './backend/src/middleware/errorHandler.js';
import { MockStudyPlanRepository } from './backend/src/repositories/mock/MockStudyPlanRepository.js';
import {
  SupabaseRestClient,
  SupabaseStudyPlanRepository,
} from './backend/src/repositories/supabase/index.js';
import { ConversationManager } from './backend/src/services/session/conversationManager.js';
import { SessionManager } from './backend/src/services/session/sessionManager.js';
import { createLogger } from './backend/src/utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer(): Promise<void> {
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
    handleNonApiNotFound: false,
  });

  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production fallback if invoked as a unified container;
    // Render deploys backend/src/server.ts independently without Vite.
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(createErrorHandler(logger));

  app.listen(config.port, '0.0.0.0', () => {
    logger.info('dev_server_started', {
      port: config.port,
      nodeEnv: config.nodeEnv,
      mode: config.nodeEnv === 'production' ? 'static-dist' : 'vite-middleware',
    });
  });
}

startServer().catch((err: unknown) => {
  process.stderr.write(
    `${JSON.stringify({
      level: 'error',
      timestamp: new Date().toISOString(),
      message: 'server_boot_failed',
      error: err instanceof Error ? err.message : String(err),
    })}\n`,
  );
  process.exit(1);
});
