import type {
  RetrievalEvalCase,
  RetrievalEvalCaseResult,
  RetrievalEvalReport,
  RetrievalEvalSummary,
} from '../../types/retrieval.js';
import type { HybridRetriever } from './interfaces.js';

function summarize(
  cases: ReadonlyArray<RetrievalEvalCaseResult>,
  topK: number,
): RetrievalEvalSummary {
  const total = cases.length;
  if (total === 0) {
    return {
      topK,
      totalCases: 0,
      hitRateAtK: 0,
      meanPrecisionAtK: 0,
      meanRecallAtK: 0,
      meanReciprocalRank: 0,
      keywordHitRate: 0,
      forbiddenViolations: 0,
      isMockRetrieval: true,
    };
  }

  const hits = cases.filter((c) => c.hitAtK).length;
  const sumPrecision = cases.reduce((acc, c) => acc + c.precisionAtK, 0);
  const sumRecall = cases.reduce((acc, c) => acc + c.recallAtK, 0);
  const sumMrr = cases.reduce((acc, c) => acc + c.reciprocalRank, 0);
  const keywordCases = cases.filter((c) => c.keywordChecked !== false);
  const keywordHits = keywordCases.filter((c) => c.keywordHit).length;
  const forbiddenViolations = cases.filter((c) => c.forbiddenViolation).length;

  return {
    topK,
    totalCases: total,
    hitRateAtK: hits / total,
    meanPrecisionAtK: sumPrecision / total,
    meanRecallAtK: sumRecall / total,
    meanReciprocalRank: sumMrr / total,
    keywordHitRate:
      keywordCases.length > 0 ? keywordHits / keywordCases.length : 0,
    forbiddenViolations,
    isMockRetrieval: true,
  };
}

/**
 * Repeatable retrieval evaluation harness computing Precision@K, Recall@K,
 * Hit Rate@K, Mean Reciprocal Rank (MRR), keyword coverage, and forbidden-doc
 * violations. Keeps English and raw Kannada/Hindi cross-lingual metrics
 * strictly separate so mock-stage limitations are reported honestly.
 */
export async function evaluateRetriever(
  retriever: HybridRetriever,
  dataset: ReadonlyArray<RetrievalEvalCase>,
  topK = 3,
): Promise<RetrievalEvalReport> {
  const caseResults: RetrievalEvalCaseResult[] = [];

  for (const testCase of dataset) {
    const response = await retriever.retrieve({
      query: testCase.query,
      topK,
      filter: testCase.filter,
    });

    const retrievedIds = response.results.map((r) => r.documentId);
    const uniqueRetrievedIds = Array.from(new Set(retrievedIds));
    const expectedSet = new Set(testCase.expectedDocumentIds);
    const forbiddenSet = new Set(testCase.forbiddenDocumentIds ?? []);

    const relevantChunkCount = retrievedIds.filter((id) =>
      expectedSet.has(id),
    ).length;
    const matchedUniqueExpectedCount = uniqueRetrievedIds.filter((id) =>
      expectedSet.has(id),
    ).length;

    const firstRelevantIdx = retrievedIds.findIndex((id) =>
      expectedSet.has(id),
    );
    const reciprocalRank =
      firstRelevantIdx >= 0 ? 1 / (firstRelevantIdx + 1) : 0;
    const hitAtK = firstRelevantIdx >= 0;

    const precisionAtK =
      response.results.length > 0
        ? relevantChunkCount / response.results.length
        : 0;
    const recallAtK =
      expectedSet.size > 0 ? matchedUniqueExpectedCount / expectedSet.size : 1;

    const combinedText = response.results
      .map((r) => `${r.sectionTitle} ${r.content}`)
      .join(' ')
      .toLowerCase();
    const expectedKeywords = testCase.expectedKeywords ?? [];
    const keywordChecked = expectedKeywords.length > 0;
    const keywordHit =
      keywordChecked &&
      expectedKeywords.some((kw) => combinedText.includes(kw.toLowerCase()));

    const forbiddenViolation = retrievedIds.some((id) => forbiddenSet.has(id));

    caseResults.push({
      caseId: testCase.caseId,
      query: testCase.query,
      language: testCase.language,
      origin: testCase.origin,
      hitAtK,
      precisionAtK,
      recallAtK,
      reciprocalRank,
      keywordHit,
      keywordChecked,
      forbiddenViolation,
      retrievedDocumentIds: retrievedIds,
      expectedDocumentIds: testCase.expectedDocumentIds,
      topCitation: response.results[0]?.citationLabel,
    });
  }

  const englishCases = caseResults.filter((c) => c.language === 'en');
  const crossLingualCases = caseResults.filter((c) => c.language !== 'en');

  return {
    evaluatedAt: new Date().toISOString(),
    topK,
    isMockRetrieval: true,
    overall: summarize(caseResults, topK),
    english: summarize(englishCases, topK),
    multilingualCrossLingual: summarize(crossLingualCases, topK),
    cases: caseResults,
  };
}
