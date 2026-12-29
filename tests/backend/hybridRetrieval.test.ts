import { describe, expect, it } from 'vitest';
import { MockChunkRepository } from '../../backend/src/repositories/mock/MockChunkRepository.js';
import { MockDocumentRepository } from '../../backend/src/repositories/mock/MockDocumentRepository.js';
import { ingestKnowledgeBase } from '../../backend/src/services/knowledgeBase/index.js';
import {
  HybridRetrievalService,
  evaluateRetriever,
} from '../../backend/src/services/retrieval/index.js';
import type { RetrievalEvalCase } from '../../backend/src/types/retrieval.js';
import { CURATED_ENGLISH_EVAL_CASES } from './fixtures/retrievalEvalDataset.js';

async function buildIngestedRetriever() {
  const documentRepository = new MockDocumentRepository([]);
  const chunkRepository = new MockChunkRepository([]);
  const { report, chunkMetadata } = await ingestKnowledgeBase({
    documentRepository,
    chunkRepository,
  });

  const retriever = new HybridRetrievalService({
    documentRepository,
    chunkRepository,
    chunkMetadata,
  });

  return {
    documentRepository,
    chunkRepository,
    chunkMetadata,
    report,
    retriever,
  };
}

describe('Stage 03 — Mock-Backed Hybrid Retrieval & Evaluation Harness', () => {
  it('evaluates repeatable English dataset cleanly with zero forbidden-doc violations', async () => {
    const { report, retriever } = await buildIngestedRetriever();

    const mlCases: RetrievalEvalCase[] = report.multilingualEvalQueries.map(
      (q) => ({
        caseId: q.queryId,
        query: q.query,
        language: q.language,
        category: 'multilingual_test_file',
        expectedDocumentIds: q.expectedDocumentIds,
        forbiddenDocumentIds: ['NIT-LANG-TEST-2026-01'],
        origin: 'multilingual_test_file',
      }),
    );

    const evalReport = await evaluateRetriever(
      retriever,
      [...CURATED_ENGLISH_EVAL_CASES, ...mlCases],
      3,
    );

    expect(evalReport.isMockRetrieval).toBe(true);
    expect(evalReport.english.totalCases).toBe(
      CURATED_ENGLISH_EVAL_CASES.length + 5,
    );
    expect(evalReport.english.hitRateAtK).toBeGreaterThanOrEqual(0.95);
    expect(evalReport.english.meanReciprocalRank).toBeGreaterThanOrEqual(0.85);
    expect(evalReport.english.keywordHitRate).toBeGreaterThanOrEqual(0.85);
    expect(evalReport.overall.forbiddenViolations).toBe(0);

    // Raw Kannada/Hindi queries are tracked separately so mock limitations stay transparent.
    expect(evalReport.multilingualCrossLingual.totalCases).toBe(10);
    expect(evalReport.multilingualCrossLingual.forbiddenViolations).toBe(0);
  });

  it('excludes confidential, restricted, superseded, and evaluation-only content by default', async () => {
    const { documentRepository, chunkRepository, retriever } =
      await buildIngestedRetriever();

    await documentRepository.registerDocument({
      documentId: 'NIT-CONF-001',
      title: 'Confidential Disciplinary Memo',
      category: 'Administration',
      department: 'Admin',
      description: 'Restricted test record',
      sourceOwner: 'Registrar',
      authorityLevel: 'institutional_policy',
      confidentialityLevel: 'confidential',
      version: '1.0',
      status: 'active',
      contentHash: 'conf-hash-1',
      effectiveFrom: '2026-07-01',
      isMockDemoData: true,
    });
    await chunkRepository.saveChunks([
      {
        chunkId: 'NIT-CONF-001-c01',
        documentId: 'NIT-CONF-001',
        documentVersion: '1.0',
        chunkIndex: 0,
        content: 'SECRET attendance override policy alpha-token-999.',
        sectionTitle: 'Confidential Memo',
        department: 'Admin',
        category: 'Administration',
        accessLevel: 'confidential',
        contentHash: 'conf-chk-1',
        isMockDemoData: true,
      },
    ]);

    const res = await retriever.retrieve({
      query: 'attendance override alpha-token-999',
      topK: 5,
    });
    expect(res.isMockRetrieval).toBe(true);
    expect(res.retrievalMode).toBe('hybrid_mock');
    expect(res.excludedByAccessOrStatus).toBeGreaterThanOrEqual(1);
    expect(res.results.some((r) => r.documentId === 'NIT-CONF-001')).toBe(
      false,
    );
    expect(
      res.results.some((r) => r.documentId === 'NIT-LANG-TEST-2026-01'),
    ).toBe(false);

    // Deactivating a document immediately removes it from retrieval.
    await documentRepository.setDocumentStatus('NIT-EVT-2026-01', 'superseded');
    const eventsAfter = await retriever.retrieve({
      query: 'TechNova event registration venue',
      topK: 5,
    });
    expect(
      eventsAfter.results.some((r) => r.documentId === 'NIT-EVT-2026-01'),
    ).toBe(false);
  });

  it('supports department filtering and excludes PENDING CONFIRMATION chunks when requested', async () => {
    const { retriever } = await buildIngestedRetriever();

    const bcaOnly = await retriever.retrieve({
      query: 'syllabus Unit 1 database accounting',
      topK: 5,
      filter: { department: 'BCA' },
    });
    expect(bcaOnly.results.length).toBeGreaterThan(0);
    expect(bcaOnly.results.every((r) => r.department === 'BCA')).toBe(true);

    const noPending = await retriever.retrieve({
      query: 'Ganesh Chaturthi Deepavali holidays revaluation fee',
      topK: 5,
      filter: { excludePendingConfirmation: true },
    });
    expect(
      noPending.results.every((r) => r.hasPendingConfirmation === false),
    ).toBe(true);

    const emptyQuery = await retriever.retrieve({ query: '   ', topK: 5 });
    expect(emptyQuery.results).toEqual([]);
    expect(emptyQuery.totalCandidatesEvaluated).toBe(0);
  });

  it('returns exact citation labels and SourceReference metadata on retrieved hits', async () => {
    const { retriever } = await buildIngestedRetriever();

    const res = await retriever.retrieve({
      query: 'EXAM-ATT-001 minimum attendance 75%',
      topK: 3,
    });
    expect(res.results.length).toBeGreaterThan(0);
    const top = res.results[0];
    expect(top.documentId).toBe('NIT-EXAM-RULES-2026-01');
    expect(top.citationLabel).toBe('[NIT-EXAM-RULES-2026-01, EXAM-ATT-001]');
    expect(top.sourceReference.documentId).toBe('NIT-EXAM-RULES-2026-01');
    expect(top.sourceReference.chunkId).toBe(top.chunkId);
    expect(top.isMockDemoData).toBe(true);
  });
});
