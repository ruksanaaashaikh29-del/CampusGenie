import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../backend/src/app.js';
import { loadConfig } from '../../backend/src/config/env.js';
import { MockChunkRepository } from '../../backend/src/repositories/mock/MockChunkRepository.js';
import { MockDocumentRepository } from '../../backend/src/repositories/mock/MockDocumentRepository.js';
import { ingestKnowledgeBase } from '../../backend/src/services/knowledgeBase/index.js';
import { PrivateKnowledgeBaseService } from '../../backend/src/services/knowledgeBase/privateKnowledgeBaseService.js';
import { runRagPipeline } from '../../backend/src/services/ragPipeline/index.js';
import { HybridRetrievalService } from '../../backend/src/services/retrieval/index.js';
import type { ChunkMetadata } from '../../backend/src/types/knowledgeBase.js';
import { createLogger } from '../../backend/src/utils/logger.js';

async function createSeededRetriever() {
  const documentRepository = new MockDocumentRepository([]);
  const chunkRepository = new MockChunkRepository([]);
  const chunkMetadata = new Map<string, ChunkMetadata>();
  await ingestKnowledgeBase({
    documentRepository,
    chunkRepository,
    chunkMetadataStore: chunkMetadata,
  });
  return new HybridRetrievalService({
    documentRepository,
    chunkRepository,
    chunkMetadata,
  });
}

function makeTestApp(
  retriever: HybridRetrievalService,
  privateKbService: PrivateKnowledgeBaseService,
) {
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    GEMINI_API_KEY: '',
    SUPABASE_URL: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
  });
  return createApp(config, {
    logger: createLogger('error'),
    retriever,
    privateKbService,
    handleNonApiNotFound: true,
  });
}

async function createSession(
  app: ReturnType<typeof makeTestApp>,
  name: string,
) {
  const res = await request(app).post('/api/auth/session').send({
    displayName: name,
    department: 'CS',
    role: 'student',
  });
  expect(res.status).toBe(201);
  return res.body.sessionToken as string;
}

describe('SKILL_RAG — RAG Pipeline Designer', () => {
  it('analyzes the 8 authoritative campus docs and produces cost/storage & SKILL_RAG report', async () => {
    const retriever = await createSeededRetriever();
    const result = await runRagPipeline(
      {
        action: 'design',
        corpus: 'campus',
      },
      { retriever },
    );

    expect(result.corpusStats.documentCount).toBe(8);
    expect(result.corpusStats.excludedEvalDocCount).toBe(1);
    expect(result.corpusStats.totalTokens).toBeGreaterThan(500);
    expect(result.designRecommendation.recommendedStrategy).toBe(
      'document_aware',
    );
    expect(result.designRecommendation.embeddingModel).toBe(
      'gemini-embedding-2',
    );
    expect(result.designRecommendation.embeddingDimensions).toBe(768);
    expect(
      result.designRecommendation.costAndStorage.totalStorageBytes,
    ).toBeGreaterThan(0);
    expect(
      result.designRecommendation.modelComparison.length,
    ).toBeGreaterThanOrEqual(3);

    // Report format matches SKILL_RAG template
    expect(result.formattedReport).toContain('RAG Pipeline | design | campus');
    expect(result.formattedReport).toContain('Design Recommendations:');
    expect(result.formattedReport).toContain('Action:');
  });

  it('compares fixed, recursive, semantic, and document_aware chunking with boundary and metadata audits', async () => {
    const retriever = await createSeededRetriever();

    const fixed = await runRagPipeline(
      {
        action: 'chunk',
        corpus: 'campus',
        strategy: 'fixed',
        chunkSize: 256,
      },
      { retriever },
    );
    const recursive = await runRagPipeline(
      {
        action: 'chunk',
        corpus: 'campus',
        strategy: 'recursive',
        chunkSize: 512,
      },
      { retriever },
    );
    const semantic = await runRagPipeline(
      {
        action: 'chunk',
        corpus: 'campus',
        strategy: 'semantic',
        chunkSize: 512,
      },
      { retriever },
    );
    const docAware = await runRagPipeline(
      {
        action: 'chunk',
        corpus: 'campus',
        strategy: 'document_aware',
        chunkSize: 512,
      },
      { retriever },
    );

    expect(fixed.chunkAnalysis).toBeDefined();
    expect(fixed.chunkAnalysis?.metadataPreservation.sectionHeadingRate).toBe(
      0,
    );
    expect(fixed.chunkAnalysis?.totalChunks).toBeGreaterThan(
      recursive.chunkAnalysis?.totalChunks ?? 0,
    );

    expect(
      recursive.chunkAnalysis?.metadataPreservation.sourceDocumentRate,
    ).toBe(1);
    expect(
      recursive.chunkAnalysis?.metadataPreservation.sectionHeadingRate,
    ).toBe(1);
    expect(semantic.chunkAnalysis?.totalChunks).toBeGreaterThan(0);

    expect(
      docAware.chunkAnalysis?.boundaryQuality.qualityScore,
    ).toBeGreaterThanOrEqual(
      fixed.chunkAnalysis?.boundaryQuality.qualityScore ?? 0,
    );
    expect(
      docAware.chunkAnalysis?.metadataPreservation.allRequiredPresent,
    ).toBe(true);
    expect(docAware.chunkAnalysis?.sampleChunks.length).toBeGreaterThan(0);
    expect(docAware.formattedReport).toContain('Chunking & Quality Audit:');
  });

  it('evaluates retrieval at top-5 with HIGH/MEDIUM/LOW relevance, baseline delta, and zero forbidden leakage', async () => {
    const retriever = await createSeededRetriever();
    const result = await runRagPipeline(
      {
        action: 'evaluate',
        corpus: 'campus',
        topK: 5,
        compareWithBaseline: true,
        baselineTopK: 3,
      },
      { retriever },
    );

    const evalRes = result.evaluation;
    expect(evalRes).toBeDefined();
    expect(evalRes?.topK).toBe(5);
    expect(evalRes?.totalQueries).toBe(11);
    expect(evalRes?.forbiddenViolations).toBe(0);
    expect(evalRes?.hitRateAtK).toBeGreaterThanOrEqual(0.8);
    expect(evalRes?.baselineComparison).toBeDefined();
    expect(evalRes?.baselineComparison?.baselineTopK).toBe(3);

    for (const c of evalRes?.cases ?? []) {
      expect(['HIGH', 'MEDIUM', 'LOW']).toContain(c.relevance);
    }

    expect(result.formattedReport).toContain('| Query');
    expect(result.formattedReport).toContain('Precision@5');
    expect(result.formattedReport).toContain('Recall@5');
    expect(result.formattedReport).toContain('Baseline');
  });

  it('protects /api/rag/pipeline/* routes with auth, validates bodies, and isolates private session corpora', async () => {
    const retriever = await createSeededRetriever();
    const privateKbService = new PrivateKnowledgeBaseService();
    const app = makeTestApp(retriever, privateKbService);

    // Unauthenticated call returns 401
    const unauth = await request(app)
      .post('/api/rag/pipeline/design')
      .send({ corpus: 'campus' });
    expect(unauth.status).toBe(401);

    const tokenA = await createSession(app, 'Alice');
    const tokenB = await createSession(app, 'Bob');

    // Invalid body rejected with 400
    const badChunk = await request(app)
      .post('/api/rag/pipeline/chunk')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ corpus: 'campus', strategy: 'fixed', chunkSize: 12 });
    expect(badChunk.status).toBe(400);

    // Session A uploads a private document
    const uploadA = await request(app)
      .post('/api/kb/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'alice-quantum-notes.md',
        content:
          '# Quantum Lab Policy\n\nAll students must wear lab coats and log calibrations before Friday.\n\n## Safety\n\nEmergency shutoff is next to Door B.',
      });
    expect(uploadA.status).toBe(201);

    // Session A sees 1 document in its private corpus
    const designA = await request(app)
      .post('/api/rag/pipeline/design')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ corpus: 'private' });
    expect(designA.status).toBe(200);
    expect(designA.body.pipeline.corpusStats.documentCount).toBe(1);

    // Session A can chunk and evaluate its private corpus
    const evalA = await request(app)
      .post('/api/rag/pipeline/evaluate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ corpus: 'private', topK: 5 });
    expect(evalA.status).toBe(200);
    expect(evalA.body.pipeline.evaluation.totalQueries).toBe(1);
    expect(evalA.body.pipeline.evaluation.hitRateAtK).toBe(1);

    // Session B MUST NOT see Session A's private document
    const designB = await request(app)
      .post('/api/rag/pipeline/design')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ corpus: 'private' });
    expect(designB.status).toBe(200);
    expect(designB.body.pipeline.corpusStats.documentCount).toBe(0);
    expect(designB.body.pipeline.formattedReport).not.toContain(
      'alice-quantum',
    );
  });
});
