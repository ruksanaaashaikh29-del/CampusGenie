import type { PrivateKnowledgeBaseService } from '../knowledgeBase/privateKnowledgeBaseService.js';
import type { HybridRetriever } from '../retrieval/interfaces.js';
import type {
  RetrievalQuery,
  RetrievalResponse,
} from '../../types/retrieval.js';
import { analyzeCorpusChunking } from './ragChunkAnalyzer.js';
import {
  analyzeCorpusStats,
  buildDesignRecommendation,
  loadCampusCorpusDocuments,
} from './ragCorpusAnalyzer.js';
import { runRagEvaluation } from './ragEvalService.js';
import type {
  RagCorpusDocumentInput,
  RagPipelineResult,
  RagPipelineRunOptions,
} from './ragPipelineTypes.js';
import { formatRagPipelineReport } from './ragReportFormatter.js';

export * from './ragPipelineTypes.js';
export {
  EMBEDDING_PRICING_PROFILES,
  analyzeCorpusStats,
  buildDesignRecommendation,
  estimateCostAndStorage,
  formatStorageBytes,
  loadCampusCorpusDocuments,
} from './ragCorpusAnalyzer.js';
export { analyzeCorpusChunking } from './ragChunkAnalyzer.js';
export { DEFAULT_CAMPUS_EVAL_CASES } from './defaultCampusEvalCases.js';
export { runRagEvaluation } from './ragEvalService.js';
export { formatRagPipelineReport } from './ragReportFormatter.js';

function createPrivateSessionRetriever(
  privateKbService: PrivateKnowledgeBaseService,
  sessionRef: string,
): HybridRetriever {
  return {
    async retrieve(request: RetrievalQuery): Promise<RetrievalResponse> {
      const results = privateKbService.retrieve(
        sessionRef,
        request.query,
        request.topK,
      );
      return {
        query: request.query,
        normalizedQuery: request.query.toLowerCase().trim(),
        retrievalMode: 'hybrid_mock',
        isMockRetrieval: true,
        totalCandidatesEvaluated: results.length,
        excludedByAccessOrStatus: 0,
        results,
        appliedFilter: request.filter ?? {},
      };
    },
  };
}

function buildNextSteps(result: {
  action: RagPipelineRunOptions['action'];
  corpus: RagPipelineRunOptions['corpus'];
  docCount: number;
  boundaryMidSentence?: number;
  missingHeadings?: number;
  lowRelevanceCount?: number;
  forbiddenViolations?: number;
}): string[] {
  if (result.docCount === 0) {
    return [
      'Upload at least one document in Private Knowledge Base before running pipeline analysis on the private corpus.',
    ];
  }

  const steps: string[] = [];
  if (result.action === 'design') {
    steps.push(
      'Run chunk action with the recommended strategy to verify boundary quality and metadata preservation.',
    );
    steps.push(
      'Run evaluate action at top-5 to record baseline precision@5, recall@5, and relevance scores.',
    );
  } else if (result.action === 'chunk') {
    if ((result.boundaryMidSentence ?? 0) > 0) {
      steps.push(
        `Detected ${result.boundaryMidSentence} mid-sentence boundary cuts; test document_aware or recursive chunking with overlap.`,
      );
    }
    if ((result.missingHeadings ?? 0) > 0) {
      steps.push(
        'Heading metadata is missing on some chunks; enable recursive or document_aware splitting to preserve section headings for citations.',
      );
    }
    steps.push(
      'Proceed to evaluate action to verify precision@5 and recall@5 impact.',
    );
  } else {
    if ((result.forbiddenViolations ?? 0) > 0) {
      steps.push(
        'Investigate forbidden evaluation-document leakage immediately before deploying.',
      );
    }
    if ((result.lowRelevanceCount ?? 0) > 0) {
      steps.push(
        `${result.lowRelevanceCount} query(s) scored LOW relevance; tune chunk size, overlap, or add domain-specific query terms.`,
      );
    } else {
      steps.push(
        'All evaluated queries achieved HIGH or MEDIUM relevance. Re-run after future document additions.',
      );
    }
  }
  return steps;
}

/**
 * Orchestrates the complete SKILL_RAG (rag-pipeline v0.1.0) workflow for either
 * the built-in Northstar campus demo corpus or an authenticated session's private KB.
 */
export async function runRagPipeline(
  options: RagPipelineRunOptions,
  deps: {
    retriever: HybridRetriever;
    privateKbService?: PrivateKnowledgeBaseService;
    sessionRef?: string;
    campusSourceDir?: string;
  },
): Promise<RagPipelineResult> {
  let documents: RagCorpusDocumentInput[] = [];
  let excludedEvalDocCount = 0;

  if (options.corpus === 'private') {
    if (deps.privateKbService && deps.sessionRef) {
      documents = deps.privateKbService
        .getSessionDocumentsForAnalysis(deps.sessionRef)
        .map((doc) => ({
          documentId: doc.documentId,
          name: doc.name,
          title: doc.title,
          sourcePath: doc.sourcePath,
          format: doc.format,
          text: doc.text,
          hasPageNumbers: doc.format === 'pdf',
          ingestedAt: doc.ingestedAt,
        }));
    }
  } else {
    const loaded = await loadCampusCorpusDocuments(deps.campusSourceDir);
    documents = loaded.documents;
    excludedEvalDocCount = loaded.excludedEvalDocCount;
  }

  const corpusStats = analyzeCorpusStats(
    options.corpus,
    documents,
    excludedEvalDocCount,
  );

  const initialDesign = buildDesignRecommendation(corpusStats, {
    embeddingModel: options.embeddingModel,
    embeddingDimensions: options.embeddingDimensions,
  });

  const strategyUsed = options.strategy ?? initialDesign.recommendedStrategy;
  const chunkSizeUsed = options.chunkSize ?? initialDesign.recommendedChunkSize;
  const overlapTokensUsed =
    options.overlapTokens ?? initialDesign.recommendedOverlap;

  const chunkAnalysis = analyzeCorpusChunking({
    documents,
    strategy: strategyUsed,
    chunkSize: chunkSizeUsed,
    overlapTokens: overlapTokensUsed,
    embeddingModel: options.embeddingModel,
    embeddingDimensions: options.embeddingDimensions,
  });

  const designRecommendation = buildDesignRecommendation(corpusStats, {
    estimatedChunkCount: chunkAnalysis.totalChunks,
    embeddingModel: options.embeddingModel,
    embeddingDimensions: options.embeddingDimensions,
  });

  let evaluation: RagPipelineResult['evaluation'];
  if (options.action === 'evaluate') {
    if (options.corpus === 'private') {
      const privateRetriever =
        deps.privateKbService && deps.sessionRef
          ? createPrivateSessionRetriever(
              deps.privateKbService,
              deps.sessionRef,
            )
          : deps.retriever;
      const defaultPrivateQueries =
        options.customQueries && options.customQueries.length > 0
          ? options.customQueries
          : documents.slice(0, 5).map((doc) => ({
              query: `What information is covered in ${doc.title}?`,
              expectedDocumentIds: [doc.documentId],
            }));

      evaluation =
        documents.length > 0
          ? await runRagEvaluation({
              retriever: privateRetriever,
              topK: options.topK ?? 5,
              compareWithBaseline: options.compareWithBaseline,
              baselineTopK: options.baselineTopK ?? 3,
              customQueries: defaultPrivateQueries,
            })
          : {
              topK: options.topK ?? 5,
              totalQueries: 0,
              hitRateAtK: 0,
              meanPrecisionAtK: 0,
              meanRecallAtK: 0,
              meanReciprocalRank: 0,
              keywordHitRate: 0,
              forbiddenViolations: 0,
              relevanceBreakdown: { high: 0, medium: 0, low: 0 },
              isMockRetrieval: true,
              usedCustomQueries: false,
              cases: [],
            };
    } else {
      evaluation = await runRagEvaluation({
        retriever: deps.retriever,
        topK: options.topK ?? 5,
        compareWithBaseline: options.compareWithBaseline,
        baselineTopK: options.baselineTopK ?? 3,
        customQueries: options.customQueries,
      });
    }
  }

  const nextSteps = buildNextSteps({
    action: options.action,
    corpus: options.corpus,
    docCount: documents.length,
    boundaryMidSentence:
      chunkAnalysis?.boundaryQuality.midSentenceBoundaryCount,
    missingHeadings: chunkAnalysis
      ? chunkAnalysis.metadataPreservation.totalChunks -
        chunkAnalysis.metadataPreservation.withSectionHeading
      : 0,
    lowRelevanceCount: evaluation?.relevanceBreakdown.low,
    forbiddenViolations: evaluation?.forbiddenViolations,
  });

  const baseResult: Omit<RagPipelineResult, 'formattedReport'> = {
    action: options.action,
    corpus: options.corpus,
    corpusStats,
    strategyUsed,
    chunkSizeUsed,
    overlapTokensUsed: chunkAnalysis?.overlapTokens ?? overlapTokensUsed,
    designRecommendation,
    chunkAnalysis: options.action === 'chunk' ? chunkAnalysis : undefined,
    evaluation,
    nextSteps,
    generatedAt: new Date().toISOString(),
  };

  // Preserve boundary & metadata insight during design action as well
  if (options.action === 'design' && chunkAnalysis) {
    baseResult.chunkAnalysis = chunkAnalysis;
  }

  return {
    ...baseResult,
    formattedReport: formatRagPipelineReport(baseResult),
  };
}
