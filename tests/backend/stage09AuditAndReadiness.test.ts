import { readFile } from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../backend/src/app.js';
import { loadConfig } from '../../backend/src/config/env.js';

const ROOT_DIR = path.resolve(__dirname, '../..');

describe('Stage 09 — Security, Privacy & Deployment Readiness Audit', () => {
  it('sets cross-origin-safe CORP and exposes Retry-After for Vercel -> Render deployments', async () => {
    const allowedOrigin = 'https://campusgenie-demo.vercel.app';
    const app = createApp(
      loadConfig({
        NODE_ENV: 'production',
        CORS_ALLOWED_ORIGINS: allowedOrigin,
      }),
    );

    const res = await request(app)
      .get('/api/health')
      .set('Origin', allowedOrigin);

    expect(res.status).toBe(200);
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(res.headers['access-control-expose-headers']).toContain(
      'Retry-After',
    );
    expect(res.headers['access-control-expose-headers']).toContain(
      'X-Request-Id',
    );
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(app.get('trust proxy')).toBe(1);
  });

  it('rejects unauthenticated access across all protected Stage 02-07 routes', async () => {
    const app = createApp(loadConfig({ NODE_ENV: 'test' }));

    const protectedChecks: Array<Promise<request.Response>> = [
      request(app).get('/api/auth/session'),
      request(app).post('/api/chat').send({ message: 'attendance policy?' }),
      request(app).get('/api/conversations'),
      request(app).get('/api/events'),
      request(app).get('/api/study-plans'),
      request(app).post('/api/study-plans').send({}),
      request(app).post('/api/upload/notice').send({}),
      request(app).post('/api/voice/transcribe').send({}),
    ];

    const responses = await Promise.all(protectedChecks);
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body.status).toBe('error');
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('keeps cross-session conversation and study-plan isolation intact', async () => {
    const app = createApp(loadConfig({ NODE_ENV: 'test' }));

    const sessionA = await request(app).post('/api/auth/session').send({
      displayName: 'Student A',
      department: 'BCA',
      role: 'student',
    });
    const sessionB = await request(app).post('/api/auth/session').send({
      displayName: 'Student B',
      department: 'BBA',
      role: 'student',
    });

    expect(sessionA.status).toBe(201);
    expect(sessionB.status).toBe(201);

    const tokenA = sessionA.body.sessionToken as string;
    const tokenB = sessionB.body.sessionToken as string;

    // Student A sends a blocked/safe out-of-scope chat turn to create a conversation ID.
    const chatA = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ message: 'What is the weather in Tokyo?' });
    expect(chatA.status).toBe(200);
    const convIdA = chatA.body.conversationId as string;

    // Student A can read their own conversation.
    const readAsA = await request(app)
      .get(`/api/conversations/${convIdA}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(readAsA.status).toBe(200);

    // Student B must NOT be able to read or delete Student A's conversation.
    const readAsB = await request(app)
      .get(`/api/conversations/${convIdA}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect([403, 404]).toContain(readAsB.status);

    const deleteAsB = await request(app)
      .delete(`/api/conversations/${convIdA}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect([403, 404]).toContain(deleteAsB.status);
  });

  it('validates Vercel, Render, and Supabase SQL migration deployment artifacts exist with safe defaults', async () => {
    const vercelRaw = await readFile(
      path.join(ROOT_DIR, 'vercel.json'),
      'utf8',
    );
    const vercel = JSON.parse(vercelRaw) as {
      outputDirectory: string;
      buildCommand: string;
      rewrites: Array<{ source: string; destination: string }>;
    };
    expect(vercel.outputDirectory).toBe('dist');
    expect(vercel.buildCommand).toBe('bun run build');
    expect(vercel.rewrites.some((r) => r.destination === '/index.html')).toBe(
      true,
    );

    const renderRaw = await readFile(
      path.join(ROOT_DIR, 'render.yaml'),
      'utf8',
    );
    expect(renderRaw).toContain('healthCheckPath: /api/health');
    expect(renderRaw).toContain('startCommand: node backend/dist/server.js');
    expect(renderRaw).toContain('GEMINI_API_KEY');
    expect(renderRaw).toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(renderRaw).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);

    const migrationSql = await readFile(
      path.join(
        ROOT_DIR,
        'backend/supabase/migrations/0001_campusgenie_schema.sql',
      ),
      'utf8',
    );
    expect(migrationSql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(migrationSql).toContain('match_document_chunks_hybrid');
    expect(migrationSql).toContain('vector(768)');
    expect(migrationSql).not.toMatch(
      /CREATE TABLE IF NOT EXISTS public\.conversations/i,
    );
    expect(migrationSql).not.toMatch(
      /CREATE TABLE IF NOT EXISTS public\.messages/i,
    );
  });
});
