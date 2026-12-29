import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../backend/src/app.js';
import { loadConfig } from '../../backend/src/config/env.js';
import { SecurityAuditLogger } from '../../backend/src/services/guardrails/securityAuditLogger.js';
import { createLogger } from '../../backend/src/utils/logger.js';

describe('Stage 04 — Rate Limiting, Security Headers & Audit Privacy', () => {
  it('enforces API rate limit with 429, Retry-After, and audit logging while exempting /api/health', async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
      RATE_LIMIT_WINDOW_MS: '60000',
      RATE_LIMIT_MAX_REQUESTS: '3',
      RATE_LIMIT_AUTH_MAX_REQUESTS: '2',
    });
    const auditLogger = new SecurityAuditLogger({
      logger: createLogger('silent'),
    });
    const app = createApp(config, { auditLogger });

    // Health probes remain exempt even past the request limit.
    for (let i = 0; i < 5; i += 1) {
      const health = await request(app).get('/api/health');
      expect(health.status).toBe(200);
    }

    // Two valid session creations succeed; the third hits the stricter auth limit.
    const identity = {
      displayName: 'Demo Student',
      department: 'BCA',
      role: 'student',
    };
    const r1 = await request(app).post('/api/auth/session').send(identity);
    expect(r1.status).toBe(201);
    expect(r1.headers['x-ratelimit-limit']).toBeDefined();

    const r2 = await request(app).post('/api/auth/session').send(identity);
    expect(r2.status).toBe(201);

    const r3 = await request(app).post('/api/auth/session').send(identity);
    expect(r3.status).toBe(429);
    expect(r3.body.error.code).toBe('RATE_LIMITED');
    expect(Number(r3.headers['retry-after'])).toBeGreaterThanOrEqual(1);

    // Confirm audit event recorded without leaking issued session tokens.
    expect(typeof r1.body.sessionToken).toBe('string');
    expect(typeof r2.body.sessionToken).toBe('string');
    const events = auditLogger.getRecentEvents(20);
    expect(events.some((e) => e.type === 'rate_limit_exceeded')).toBe(true);
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(r1.body.sessionToken);
    expect(serialized).not.toContain(r2.body.sessionToken);
  });

  it('rejects disallowed CORS origins and preserves API hardening headers', async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
    });
    const app = createApp(config);

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CORS_ORIGIN_FORBIDDEN');
    expect(blocked.headers['x-content-type-options']).toBe('nosniff');
    expect(blocked.headers['permissions-policy']).toContain(
      'microphone=(self)',
    );
    expect(blocked.headers['cache-control']).toBe('no-store');
  });
});
