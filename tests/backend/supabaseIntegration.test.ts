import type { GoogleGenAI } from '@google/genai';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../backend/src/app.js';
import {
  ConfigValidationError,
  loadConfig,
} from '../../backend/src/config/env.js';
import {
  SupabaseChunkRepository,
  SupabaseDocumentRepository,
  SupabaseEventRepository,
  SupabaseRestClient,
  SupabaseStudyPlanRepository,
} from '../../backend/src/repositories/supabase/index.js';
import { GeminiEmbeddingProvider } from '../../backend/src/services/ai/geminiEmbeddingProvider.js';
import { SupabaseHybridRetriever } from '../../backend/src/services/retrieval/supabaseHybridRetriever.js';
import { AppError, ForbiddenError } from '../../backend/src/utils/errors.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Stage 08 — Supabase config, embeddings, adapters & health', () => {
  it('ignores placeholder Supabase env vars and rejects invalid SUPABASE_URL', () => {
    const placeholders = loadConfig({
      NODE_ENV: 'test',
      SUPABASE_URL: 'MY_SUPABASE_URL',
      SUPABASE_SERVICE_ROLE_KEY: 'MY_SUPABASE_SERVICE_ROLE_KEY',
    });
    expect(placeholders.supabase.url).toBeUndefined();
    expect(placeholders.supabase.serviceRoleKey).toBeUndefined();

    const configured = loadConfig({
      NODE_ENV: 'test',
      SUPABASE_URL: 'https://demo-proj.supabase.co/rest/v1',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-role-test-key',
      GEMINI_EMBEDDING_MODEL: 'gemini-embedding-2',
      GEMINI_EMBEDDING_DIMENSIONS: '768',
    });
    expect(configured.supabase.url).toBe('https://demo-proj.supabase.co');
    expect(configured.supabase.serviceRoleKey).toBe('svc-role-test-key');
    expect(configured.gemini.embeddingModel).toBe('gemini-embedding-2');
    expect(configured.gemini.embeddingDimensions).toBe(768);

    expect(() =>
      loadConfig({
        NODE_ENV: 'test',
        SUPABASE_URL: 'ftp://invalid.supabase.co',
      }),
    ).toThrow(ConfigValidationError);
  });

  it('generates embeddings via ai.models.embedContent and fails explicitly without key or vectors', async () => {
    const embedSpy = vi.fn().mockResolvedValue({
      embeddings: [{ values: [0.1, 0.2, 0.3] }],
    });
    const provider = new GeminiEmbeddingProvider({
      config: {
        apiKey: 'test-gemini-key',
        embeddingModel: 'gemini-embedding-2',
        embeddingDimensions: 768,
      },
      client: { models: { embedContent: embedSpy } } as unknown as GoogleGenAI,
    });

    const vector = await provider.embedQuery('  attendance rules  ');
    expect(vector).toEqual([0.1, 0.2, 0.3]);
    expect(embedSpy).toHaveBeenCalledWith({
      model: 'gemini-embedding-2',
      contents: ['attendance rules'],
      config: { outputDimensionality: 768 },
    });

    const unconfigured = new GeminiEmbeddingProvider({
      config: {
        embeddingModel: 'gemini-embedding-2',
        embeddingDimensions: 768,
      },
    });
    await expect(unconfigured.embedQuery('hello')).rejects.toMatchObject({
      code: 'AI_NOT_CONFIGURED',
      statusCode: 503,
    });

    const emptyProvider = new GeminiEmbeddingProvider({
      config: {
        apiKey: 'test-gemini-key',
        embeddingModel: 'gemini-embedding-2',
        embeddingDimensions: 768,
      },
      client: {
        models: {
          embedContent: vi.fn().mockResolvedValue({ embeddings: [] }),
        },
      } as unknown as GoogleGenAI,
    });
    await expect(emptyProvider.embedQuery('hello')).rejects.toBeInstanceOf(
      AppError,
    );
  });

  it('attaches backend-only auth headers and never leaks secrets or upstream SQL details on error', async () => {
    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse([{ document_id: 'doc-1' }]))
      .mockResolvedValueOnce(
        jsonResponse(
          { message: 'sensitive internal detail svc-secret-xyz' },
          403,
        ),
      );

    const client = new SupabaseRestClient({
      url: 'https://demo-proj.supabase.co',
      serviceRoleKey: 'svc-secret-xyz',
      fetchFn: fetchSpy,
    });

    const rows = await client.select<{ document_id: string }>('documents', {
      status: 'eq.active',
    });
    expect(rows).toEqual([{ document_id: 'doc-1' }]);

    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toBe(
      'https://demo-proj.supabase.co/rest/v1/documents?status=eq.active',
    );
    const headers = calledInit?.headers as Record<string, string>;
    expect(headers.apikey).toBe('svc-secret-xyz');
    expect(headers.Authorization).toBe('Bearer svc-secret-xyz');

    await expect(client.select('documents')).rejects.toSatisfy(
      (err: unknown) => {
        if (!(err instanceof AppError)) return false;
        return (
          err.code === 'DATABASE_AUTH_ERROR' &&
          !err.message.includes('svc-secret-xyz') &&
          !err.message.includes('sensitive')
        );
      },
    );
  });

  it('maps Supabase document, chunk, event, and session-scoped study-plan repositories accurately', async () => {
    const nowIso = '2026-08-21T06:00:00.000Z';
    const fetchSpy = vi
      .fn<typeof fetch>()
      // Document upsert
      .mockResolvedValueOnce(
        jsonResponse([
          {
            document_id: 'doc-hb',
            title: 'Student Handbook',
            category: 'Policy',
            department: 'General',
            description: 'Demo handbook',
            source_owner: 'Admin',
            authority_level: 'institutional_policy',
            confidentiality_level: 'public',
            version: '1.0',
            status: 'active',
            content_hash: 'abc123',
            effective_from: '2026-07-01T00:00:00.000Z',
            effective_until: null,
            is_mock_demo_data: true,
            created_at: nowIso,
            updated_at: nowIso,
          },
        ]),
      )
      // Chunk upsert with vector
      .mockResolvedValueOnce(
        jsonResponse([
          {
            chunk_id: 'chk-1',
            document_id: 'doc-hb',
            document_version: '1.0',
            chunk_index: 0,
            content: 'Minimum attendance is 75%.',
            section_title: 'Attendance',
            page_number: null,
            department: 'General',
            category: 'Policy',
            access_level: 'public',
            content_hash: 'hash-1',
            is_mock_demo_data: true,
            created_at: nowIso,
          },
        ]),
      )
      // Event list
      .mockResolvedValueOnce(
        jsonResponse([
          {
            event_id: 'ev-1',
            name: 'TechNova',
            description: 'Showcase',
            category: 'Technology',
            department: 'General',
            venue: 'Main Auditorium',
            start_datetime: '2026-08-21T04:00:00.000Z',
            end_datetime: '2026-08-21T11:30:00.000Z',
            registration_deadline: null,
            registration_url: null,
            is_mock_demo_data: true,
            created_at: nowIso,
            updated_at: nowIso,
          },
        ]),
      )
      // Study plan upsert ownership conflict check
      .mockResolvedValueOnce(
        jsonResponse([
          {
            plan_id: 'plan-1',
            session_ref: 'other-session',
            title: 'Private Plan',
            planning_period: 'Week 1',
            preferences: {},
            slots: [],
            status: 'draft',
            is_mock_demo_data: false,
            created_at: nowIso,
            updated_at: nowIso,
          },
        ]),
      )
      // Study plan delete scoped by sessionRef
      .mockResolvedValueOnce(jsonResponse([{ plan_id: 'plan-1' }]));

    const client = new SupabaseRestClient({
      url: 'https://demo-proj.supabase.co',
      serviceRoleKey: 'svc-test',
      fetchFn: fetchSpy,
    });

    const docRepo = new SupabaseDocumentRepository(client);
    const savedDoc = await docRepo.registerDocument({
      documentId: 'doc-hb',
      title: 'Student Handbook',
      category: 'Policy',
      department: 'General',
      description: 'Demo handbook',
      sourceOwner: 'Admin',
      authorityLevel: 'institutional_policy',
      confidentialityLevel: 'public',
      version: '1.0',
      status: 'active',
      contentHash: 'abc123',
      effectiveFrom: '2026-07-01T00:00:00.000Z',
      isMockDemoData: true,
    });
    expect(savedDoc.documentId).toBe('doc-hb');

    const chunkRepo = new SupabaseChunkRepository(client);
    const savedChunks = await chunkRepo.saveEnrichedChunks([
      {
        chunkId: 'chk-1',
        documentId: 'doc-hb',
        documentVersion: '1.0',
        chunkIndex: 0,
        content: 'Minimum attendance is 75%.',
        sectionTitle: 'Attendance',
        department: 'General',
        category: 'Policy',
        accessLevel: 'public',
        contentHash: 'hash-1',
        embedding: [0.1, 0.2],
        embeddingModel: 'gemini-embedding-2',
        citationLabel: '[doc-hb, Attendance]',
        isMockDemoData: true,
      },
    ]);
    expect(savedChunks).toHaveLength(1);
    const chunkReqBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body));
    expect(chunkReqBody[0].embedding).toBe('[0.1,0.2]');

    const eventRepo = new SupabaseEventRepository(client);
    const events = await eventRepo.listEvents({
      status: 'ongoing',
      referenceTime: nowIso,
    });
    expect(events).toHaveLength(1);
    expect(eventRepo.getEventStatus(events[0], nowIso)).toBe('ongoing');

    const planRepo = new SupabaseStudyPlanRepository(client);
    await expect(
      planRepo.upsertPlan({
        planId: 'plan-1',
        sessionRef: 'attacker-session',
        title: 'Overwrite',
        planningPeriod: 'Week 1',
        preferences: {},
        slots: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const deleted = await planRepo.deletePlanById('plan-1', 'owner-session');
    expect(deleted).toBe(true);
    expect(String(fetchSpy.mock.calls[4][0])).toContain(
      'session_ref=eq.owner-session',
    );
  });

  it('invokes match_document_chunks_hybrid RPC and marks response as live supabase_hybrid', async () => {
    const fetchSpy = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse([
        {
          chunk_id: 'chk-att-1',
          document_id: 'NIT-EXAM-2026',
          document_title: 'Exam and Attendance Rules',
          document_version: '1.0',
          section_title: 'Attendance Requirement',
          content: 'Students must maintain at least 75% attendance.',
          page_number: 2,
          department: 'General',
          category: 'Rules',
          access_level: 'public',
          citation_label: '[NIT-EXAM-2026, Attendance Requirement]',
          has_pending_confirmation: false,
          pending_items: [],
          is_mock_demo_data: true,
          keyword_score: 0.42,
          semantic_score: 0.88,
          rrf_score: 0.032,
        },
      ]),
    );

    const retriever = new SupabaseHybridRetriever({
      client: new SupabaseRestClient({
        url: 'https://demo-proj.supabase.co',
        serviceRoleKey: 'svc-test',
        fetchFn: fetchSpy,
      }),
      embeddingProvider: {
        modelId: 'gemini-embedding-2',
        dimensions: 768,
        embedTexts: async () => [[0.25, 0.75]],
        embedQuery: async () => [0.25, 0.75],
      },
    });

    const response = await retriever.retrieve({
      query: 'attendance requirement',
      topK: 3,
      filter: { department: 'General', allowedAccessLevels: ['public'] },
    });

    expect(response.retrievalMode).toBe('supabase_hybrid');
    expect(response.isMockRetrieval).toBe(false);
    expect(response.results).toHaveLength(1);
    expect(response.results[0].strategyScores).toEqual({
      keyword: 0.42,
      semantic: 0.88,
    });
    expect(response.results[0].sourceReference.pageNumber).toBe(2);

    const rpcPayload = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(rpcPayload.query_embedding).toBe('[0.25,0.75]');
    expect(rpcPayload.allowed_access_levels).toEqual(['public']);
    expect(rpcPayload.filter_department).toBe('General');
    expect(rpcPayload.match_count).toBe(3);
  });

  it('reports supabase and rag health accurately based on backend configuration', async () => {
    const partialApp = createApp(
      loadConfig({
        NODE_ENV: 'test',
        SUPABASE_URL: 'https://demo-proj.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'svc-test',
      }),
    );
    const partialRes = await request(partialApp).get('/api/health');
    expect(partialRes.status).toBe(200);
    expect(partialRes.body.integrations).toEqual({
      gemini: 'missing_key',
      supabase: 'configured',
      rag: 'hybrid_mock',
    });

    const fullApp = createApp(
      loadConfig({
        NODE_ENV: 'test',
        GEMINI_API_KEY: 'gemini-test-key',
        SUPABASE_URL: 'https://demo-proj.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'svc-test',
      }),
    );
    const fullRes = await request(fullApp).get('/api/health');
    expect(fullRes.status).toBe(200);
    expect(fullRes.body.integrations).toEqual({
      gemini: 'configured',
      supabase: 'configured',
      rag: 'supabase_hybrid',
    });
  });
});
