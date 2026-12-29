import type { HybridRetriever } from '../retrieval/interfaces.js';
import { evaluateRetriever } from '../retrieval/retrievalEvaluator.js';
import type { RetrievalEvalCase } from '../../types/retrieval.js';
import { DEFAULT_CAMPUS_EVAL_CASES } from './defaultCampusEvalCases.js';
import type {
  AnswerRelevanceTier,
  RagEvalBaselineComparison,
  RagEvalCaseOutcome,
  RagEvalCustomQueryInput,
  RagEvaluationResult,
} from './ragPipelineTypes.js';

function classifyRelevance(params: {
  hitAtK: boolean;
  recallAtK: number;
  precisionAtK: number;
  keywordChecked: boolean;
  keywordHit: boolean;
  forbiddenViolation: boolean;
}): AnswerRelevanceTier {
  if (params.forbiddenViolation || !params.hitAtK) {
    return 'LOW';
  }
  const keywordOk = !params.keywordChecked || params.keywordHit;
  if (params.recallAtK >= 0.99 && keywordOk && params.precisionAtK >= 0.2) {
    return 'HIGH';
  }
  return 'MEDIUM';
}

function buildDataset(customQueries?: ReadonlyArray<RagEvalCustomQueryInput>): {
  dataset: RetrievalEvalCase[];
  usedCustomQueries: boolean;
} {
  if (customQueries && customQueries.length > 0) {
    return {
      usedCustomQueries: true,
      dataset: customQueries.map((item, idx) => ({
        caseId: `custom-${String(idx + 1).padStart(2, '0')}`,
        query: item.query.trim(),
        language: 'en',
        category: 'custom',
        expectedDocumentIds: item.expectedDocumentIds,
        expectedKeywords: item.expectedKeywords,
        forbiddenDocumentIds: item.forbiddenDocumentIds,
        filter: item.filter,
        origin: 'curated_english',
      })),
    };
  }
  return {
    usedCustomQueries: false,
    dataset: [...DEFAULT_CAMPUS_EVAL_CASES],
  };
}

export async function runRagEvaluation(params: {
  retriever: HybridRetriever;
  topK?: number;
  compareWithBaseline?: boolean;
  baselineTopK?: number;
  customQueries?: ReadonlyArray<RagEvalCustomQueryInput>;
}): Promise<RagEvaluationResult> {
  const topK = Math.min(Math.max(1, Math.round(params.topK ?? 5)), 10);
  const { dataset, usedCustomQueries } = buildDataset(params.customQueries);

  const report = await evaluateRetriever(params.retriever, dataset, topK);

  const cases: RagEvalCaseOutcome[] = report.cases.map((c) => ({
    caseId: c.caseId,
    query: c.query,
    precisionAtK: Number(c.precisionAtK.toFixed(4)),
    recallAtK: Number(c.recallAtK.toFixed(4)),
    reciprocalRank: Number(c.reciprocalRank.toFixed(4)),
    hitAtK: c.hitAtK,
    keywordHit: c.keywordHit,
    forbiddenViolation: c.forbiddenViolation,
    relevance: classifyRelevance({
      hitAtK: c.hitAtK,
      recallAtK: c.recallAtK,
      precisionAtK: c.precisionAtK,
      keywordChecked: c.keywordChecked ?? false,
      keywordHit: c.keywordHit,
      forbiddenViolation: c.forbiddenViolation,
    }),
    expectedDocumentIds: c.expectedDocumentIds,
    retrievedDocumentIds: c.retrievedDocumentIds,
    topCitation: c.topCitation,
  }));

  let high = 0;
  let medium = 0;
  let low = 0;
  for (const item of cases) {
    if (item.relevance === 'HIGH') high += 1;
    else if (item.relevance === 'MEDIUM') medium += 1;
    else low += 1;
  }

  let baselineComparison: RagEvalBaselineComparison | undefined;
  if (params.compareWithBaseline) {
    const baselineTopK = Math.min(
      Math.max(1, Math.round(params.baselineTopK ?? 3)),
      10,
    );
    const baseline = await evaluateRetriever(
      params.retriever,
      dataset,
      baselineTopK,
    );
    const deltaP =
      report.overall.meanPrecisionAtK - baseline.overall.meanPrecisionAtK;
    const deltaR =
      report.overall.meanRecallAtK - baseline.overall.meanRecallAtK;
    const deltaMrr =
      report.overall.meanReciprocalRank - baseline.overall.meanReciprocalRank;

    const scoreDelta = deltaR * 0.5 + deltaMrr * 0.35 + deltaP * 0.15;
    const verdict: RagEvalBaselineComparison['verdict'] =
      scoreDelta > 0.005
        ? 'improved'
        : scoreDelta < -0.005
          ? 'regressed'
          : 'unchanged';

    baselineComparison = {
      baselineLabel: `Prior baseline (top-${baselineTopK})`,
      baselineTopK,
      baselineMeanPrecisionAtK: Number(
        baseline.overall.meanPrecisionAtK.toFixed(4),
      ),
      baselineMeanRecallAtK: Number(baseline.overall.meanRecallAtK.toFixed(4)),
      baselineMeanReciprocalRank: Number(
        baseline.overall.meanReciprocalRank.toFixed(4),
      ),
      deltaPrecisionAtK: Number(deltaP.toFixed(4)),
      deltaRecallAtK: Number(deltaR.toFixed(4)),
      deltaMrr: Number(deltaMrr.toFixed(4)),
      verdict,
    };
  }

  return {
    topK,
    totalQueries: cases.length,
    hitRateAtK: Number(report.overall.hitRateAtK.toFixed(4)),
    meanPrecisionAtK: Number(report.overall.meanPrecisionAtK.toFixed(4)),
    meanRecallAtK: Number(report.overall.meanRecallAtK.toFixed(4)),
    meanReciprocalRank: Number(report.overall.meanReciprocalRank.toFixed(4)),
    keywordHitRate: Number(report.overall.keywordHitRate.toFixed(4)),
    forbiddenViolations: report.overall.forbiddenViolations,
    relevanceBreakdown: { high, medium, low },
    isMockRetrieval: report.isMockRetrieval,
    usedCustomQueries,
    cases,
    baselineComparison,
  };
}
