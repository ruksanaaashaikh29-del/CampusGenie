import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../backend/src/app.js';
import type { AppConfig } from '../../backend/src/config/env.js';
import { ConversationManager } from '../../backend/src/services/session/conversationManager.js';
import { SessionManager } from '../../backend/src/services/session/sessionManager.js';
import { redactValue } from '../../backend/src/utils/logger.js';

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'test',
    port: 3000,
    corsAllowedOrigins: ['https://campusgenie-demo.vercel.app'],
    requestBodyLimit: '100kb',
    logLevel: 'silent',
    apiVersion: '0.1.0',
    session: {
      idleTimeoutMs: 60_000,
      absoluteTimeoutMs: 120_000,
      maxActiveSessions: 2,
      cleanupIntervalMs: 300_000,
    },
    conversation: {
      maxConversationsPerSession: 5,
      maxMessagesPerConversation: 50,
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

describe('Session API integration & security', () => {
  it('supports create, retrieve, and logout lifecycle and rejects reuse after logout', async () => {
    const app = createApp(makeConfig());

    const created = await request(app).post('/api/auth/session').send({
      displayName: 'Riya Demo',
      department: 'BCA',
      role: 'student',
    });

    expect(created.status).toBe(201);
    expect(created.body.status).toBe('ok');
    expect(created.body.tokenType).toBe('Bearer');
    expect(created.body.session.identity).toEqual({
      displayName: 'Riya Demo',
      department: 'BCA',
      role: 'student',
    });
    expect(created.body.session.demoNotice).toMatch(
      /Not institutional authentication/i,
    );

    const token = created.body.sessionToken as string;

    const fetched = await request(app)
      .get('/api/auth/session')
      .set('Authorization', `Bearer ${token}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.session.sessionRef).toBe(
      created.body.session.sessionRef,
    );
    expect(fetched.body.sessionToken).toBeUndefined();

    const loggedOut = await request(app)
      .delete('/api/auth/session')
      .set('Authorization', `Bearer ${token}`);
    expect(loggedOut.status).toBe(200);

    const reused = await request(app)
      .get('/api/auth/session')
      .set('Authorization', `Bearer ${token}`);
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects invalid demo identity and unexpected privilege/fixation fields', async () => {
    const app = createApp(makeConfig());

    const badDept = await request(app).post('/api/auth/session').send({
      displayName: 'A',
      department: 'INVALID',
    });
    expect(badDept.status).toBe(400);
    expect(badDept.body.error.code).toBe('VALIDATION_ERROR');

    const extraFields = await request(app).post('/api/auth/session').send({
      displayName: 'Demo User',
      department: 'CS',
      role: 'student',
      userId: 'admin-override',
      sessionToken: 'fixed-token',
    });
    expect(extraFields.status).toBe(400);
    expect(extraFields.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents session fixation by always issuing a new token on POST /api/auth/session', async () => {
    const app = createApp(makeConfig());

    const first = await request(app).post('/api/auth/session').send({
      displayName: 'First User',
      department: 'BCA',
      role: 'student',
    });
    const second = await request(app)
      .post('/api/auth/session')
      .set('Authorization', `Bearer ${first.body.sessionToken}`)
      .send({
        displayName: 'Second User',
        department: 'BBA',
        role: 'student',
      });

    expect(second.status).toBe(201);
    expect(second.body.sessionToken).not.toBe(first.body.sessionToken);
    expect(second.body.session.sessionRef).not.toBe(
      first.body.session.sessionRef,
    );
  });

  it('rejects missing, malformed, and forged session tokens', async () => {
    const app = createApp(makeConfig());

    const missing = await request(app).get('/api/auth/session');
    expect(missing.status).toBe(401);

    const malformed = await request(app)
      .get('/api/auth/session')
      .set('Authorization', 'Bearer short-bad-token');
    expect(malformed.status).toBe(401);

    const forged = await request(app)
      .get('/api/auth/session')
      .set('Authorization', `Bearer ${'A'.repeat(43)}`);
    expect(forged.status).toBe(401);
  });

  it('enforces expired session rejection and max active session cap', async () => {
    let now = 1_700_000_000_000;
    const config = makeConfig();
    const conversationManager = new ConversationManager(
      config.conversation,
      () => now,
    );
    const sessionManager = new SessionManager(config.session, {
      clock: () => now,
      getConversationCount: (ref) => conversationManager.countBySession(ref),
      onSessionInvalidated: (ref) =>
        conversationManager.deleteConversationsBySession(ref),
    });
    const app = createApp(config, { sessionManager, conversationManager });

    const s1 = await request(app).post('/api/auth/session').send({
      displayName: 'Cap One',
      department: 'BCA',
      role: 'student',
    });
    const s2 = await request(app).post('/api/auth/session').send({
      displayName: 'Cap Two',
      department: 'BBA',
      role: 'guest',
    });
    const s3 = await request(app).post('/api/auth/session').send({
      displayName: 'Cap Three',
      department: 'CS',
      role: 'student',
    });

    expect(s1.status).toBe(201);
    expect(s2.status).toBe(201);
    expect(s3.status).toBe(503);
    expect(s3.body.error.code).toBe('CAPACITY_EXCEEDED');

    now += 61_000;
    const expired = await request(app)
      .get('/api/auth/session')
      .set('Authorization', `Bearer ${s1.body.sessionToken}`);
    expect(expired.status).toBe(401);
  });

  it('redacts session tokens, IDs, and refs in structured log output', () => {
    const redacted = redactValue({
      sessionToken: 'abc123opaque',
      sessionId: 'sess-xyz',
      sessionRef: 'ref-uuid-1234',
      safeField: 'visible',
    }) as Record<string, unknown>;

    expect(redacted.sessionToken).toBe('[REDACTED]');
    expect(redacted.sessionId).toBe('[REDACTED]');
    expect(redacted.sessionRef).toBe('[REDACTED]');
    expect(redacted.safeField).toBe('visible');
  });
});
