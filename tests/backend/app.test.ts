import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../../backend/src/app.js';
import type { AppConfig } from '../../backend/src/config/env.js';
import { createErrorHandler } from '../../backend/src/middleware/errorHandler.js';
import { requestIdMiddleware } from '../../backend/src/middleware/requestId.js';
import { validateRequest } from '../../backend/src/middleware/validateRequest.js';
import { createLogger } from '../../backend/src/utils/logger.js';

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'test',
    port: 3000,
    corsAllowedOrigins: ['https://campusgenie-demo.vercel.app'],
    requestBodyLimit: '1kb',
    logLevel: 'silent',
    apiVersion: '0.1.0',
    session: {
      idleTimeoutMs: 30 * 60 * 1000,
      absoluteTimeoutMs: 4 * 60 * 60 * 1000,
      maxActiveSessions: 20,
      cleanupIntervalMs: 60 * 1000,
    },
    conversation: {
      maxConversationsPerSession: 5,
      maxMessagesPerConversation: 20,
      maxMessageChars: 4000,
    },
    tokenBudget: {
      maxContextTokens: 4096,
      systemPromptReserveTokens: 512,
      responseReserveTokens: 768,
      rolloverTriggerRatio: 0.75,
      recentMessageCount: 6,
    },
    rateLimit: {
      windowMs: 60_000,
      maxRequests: 60,
      authMaxRequests: 15,
      chatMaxRequests: 20,
    },
    gemini: {
      model: 'gemini-helium',
      thinkingLevel: 'low',
      requestTimeoutMs: 10_000,
      maxRetries: 1,
      embeddingModel: 'gemini-embedding-2',
      embeddingDimensions: 768,
    },
    supabase: {
      requestTimeoutMs: 10_000,
    },
    ...overrides,
  };
}

describe('Backend foundation API', () => {
  it('returns structured health payload on GET /api/health without claiming unintegrated services are healthy', async () => {
    const app = createApp(makeConfig());
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe(
      'strict-origin-when-cross-origin',
    );
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-request-id']).toBeTruthy();

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'campusgenie-api',
      institution: 'Northstar Institute of Technology (Demo)',
      environment: 'test',
      version: '0.1.0',
      requestId: response.headers['x-request-id'],
      integrations: {
        gemini: 'missing_key',
        supabase: 'not_configured',
        rag: 'hybrid_mock',
      },
    });
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('propagates a valid incoming X-Request-Id and replaces unsafe values', async () => {
    const app = createApp(makeConfig());

    const validId = 'req_valid-12345';
    const propagated = await request(app)
      .get('/api/health')
      .set('X-Request-Id', validId);
    expect(propagated.headers['x-request-id']).toBe(validId);
    expect(propagated.body.requestId).toBe(validId);

    const replaced = await request(app)
      .get('/api/health')
      .set('X-Request-Id', 'bad id with spaces; DROP TABLE');
    expect(replaced.headers['x-request-id']).not.toBe(
      'bad id with spaces; DROP TABLE',
    );
    expect(replaced.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/i);
  });

  it('returns structured 404 JSON for unknown /api routes', async () => {
    const app = createApp(makeConfig());
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      status: 'error',
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found',
      },
      requestId: response.headers['x-request-id'],
    });
  });

  it('rejects malformed JSON bodies with 400 INVALID_JSON', async () => {
    const app = createApp(makeConfig());
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"invalid": }');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
    expect(response.body.stack).toBeUndefined();
  });

  it('rejects oversized bodies exceeding REQUEST_BODY_LIMIT with 413', async () => {
    const app = createApp(makeConfig({ requestBodyLimit: '1kb' }));
    const largePayload = JSON.stringify({ text: 'a'.repeat(2048) });

    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(largePayload);

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('allows allowlisted CORS origins and handles OPTIONS preflight', async () => {
    const allowedOrigin = 'https://campusgenie-demo.vercel.app';
    const app = createApp(makeConfig({ corsAllowedOrigins: [allowedOrigin] }));

    const preflight = await request(app)
      .options('/api/health')
      .set('Origin', allowedOrigin);
    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(
      allowedOrigin,
    );
    expect(preflight.headers['vary']).toContain('Origin');

    const getResponse = await request(app)
      .get('/api/health')
      .set('Origin', allowedOrigin);
    expect(getResponse.status).toBe(200);
    expect(getResponse.headers['access-control-allow-origin']).toBe(
      allowedOrigin,
    );
  });

  it('rejects untrusted cross-origin requests with 403 CORS_ORIGIN_FORBIDDEN', async () => {
    const app = createApp(makeConfig());
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');

    expect(response.status).toBe(403);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.body.error.code).toBe('CORS_ORIGIN_FORBIDDEN');
  });

  it('hides stack traces and internal messages on unexpected errors and validates requests via Zod', async () => {
    const testApp = express();
    testApp.use(requestIdMiddleware);
    testApp.use(express.json());
    testApp.post(
      '/validated',
      validateRequest({
        body: z.object({ query: z.string().min(2) }),
      }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    testApp.get('/boom', () => {
      throw new Error('secret-internal-database-password');
    });
    testApp.use(createErrorHandler(createLogger('silent')));

    const badValidation = await request(testApp)
      .post('/validated')
      .send({ query: 'a' });
    expect(badValidation.status).toBe(400);
    expect(badValidation.body.error.code).toBe('VALIDATION_ERROR');
    expect(badValidation.body.error.details[0].path).toBe('body.query');

    const boomResponse = await request(testApp).get('/boom');
    expect(boomResponse.status).toBe(500);
    expect(boomResponse.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(boomResponse.body.error.message).toBe(
      'An unexpected error occurred',
    );
    expect(JSON.stringify(boomResponse.body)).not.toContain(
      'secret-internal-database-password',
    );
  });
});
