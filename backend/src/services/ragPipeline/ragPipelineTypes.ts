import type { SupportedKbFormat } from '../knowledgeBase/documentParser.js';
import type { RetrievalFilter } from '../../types/retrieval.js';

export type RagPipelineAction = 'design' | 'chunk' | 'evaluate';

export type RagCorpusTarget = 'campus' | 'private';

export type RagChunkStrategy =
  'fixed' | 'recursive' | 'semantic' | 'document_aware';

export type AnswerRelevanceTier = 'HIGH' | 'MEDIUM' | 'LOW';

export interface RagCorpusDocumentInput {
  documentId: string;
  name: string;
  title: string;
  sourcePath: string;
  format: SupportedKbFormat | 'txt';
  text: string;
  department?: string;
  category?: string;
  hasPageNumbers?: boolean;
  ingestedAt?: string;
  chunkingHint?: string;
}

export interface RagCorpusStats {
  corpus: RagCorpusTarget;
  corpusLabel: string;
  documentCount: number;
  excludedEvalDocCount: number;
  totalCharacters: number;
  totalTokens: number;
  avgTokensPerDocument: number;
  minTokensPerDocument: number;
  maxTokensPerDocument: number;
  formatBreakdown: Record<string, number>;
  structureSignals: {
    documentsWithHeadings: number;
    documentsWithLists: number;
    documentsWithTables: number;
    documentsWithRuleIds: number;
    documentsWithPageMarkers: number;
  };
}

export interface RagCostAndStorageEstimate {
  embeddingModel: string;
  dimensions: number;
  pricingPerMillionTokensUsd: number;
  pricingNote: string;
  estimatedEmbeddingCostUsd: number;
  vectorStorageBytes: number;
  metadataOverheadBytes: number;
  totalStorageBytes: number;
  formattedTotalStorage: string;
  chunkCountUsed: number;
}

export interface RagEmbeddingModelComparison {
  model: string;
  dimensions: number;
  pricingPerMillionTokensUsd: number;
  estimatedCostUsd: number;
  estimatedStorageBytes: number;
  recommended: boolean;
  notes: string;
}

export interface RagDesignRecommendation {
  recommendedStrategy: RagChunkStrategy;
  chunkingRationale: string;
  recommendedChunkSize: number;
  recommendedOverlap: number;
  embeddingModel: string;
  embeddingDimensions: number;
  embeddingPricingPerMillionUsd: number;
  recommendedTopK: number;
  rerankerRecommendation: string;
  retrievalRationale: string;
  modelComparison: RagEmbeddingModelComparison[];
  costAndStorage: RagCostAndStorageEstimate;
}

export interface RagBoundaryQualityAudit {
  totalBoundaries: number;
  naturalBoundaryCount: number;
  midParagraphBoundaryCount: number;
  midSentenceBoundaryCount: number;
  naturalBoundaryRate: number;
  qualityScore: number;
  qualityLabel: 'excellent' | 'good' | 'fair' | 'needs_tuning';
  notes: string;
}

export interface RagMetadataPreservationAudit {
  totalChunks: number;
  withSourceDocument: number;
  sourceDocumentRate: number;
  withSectionHeading: number;
  sectionHeadingRate: number;
  withPageNumber: number;
  pageNumberRate: number;
  pageNumberApplicable: boolean;
  withTimestamp: number;
  timestampRate: number;
  allRequiredPresent: boolean;
}

export interface RagAnalyzedChunkSample {
  chunkId: string;
  documentId: string;
  documentName: string;
  sectionTitle: string;
  sourcePath: string;
  pageNumber: number | null;
  estimatedTokens: number;
  overlapTokensApplied: number;
  boundaryEndType: 'natural' | 'mid_paragraph' | 'mid_sentence';
  preview: string;
}

export interface RagChunkAnalysisResult {
  strategy: RagChunkStrategy;
  chunkSize: number;
  overlapTokens: number;
  totalChunks: number;
  totalChunkTokens: number;
  avgChunkTokens: number;
  minChunkTokens: number;
  maxChunkTokens: number;
  boundaryQuality: RagBoundaryQualityAudit;
  metadataPreservation: RagMetadataPreservationAudit;
  costAndStorage: RagCostAndStorageEstimate;
  sampleChunks: RagAnalyzedChunkSample[];
}

export interface RagEvalCustomQueryInput {
  query: string;
  expectedDocumentIds: string[];
  expectedKeywords?: string[];
  forbiddenDocumentIds?: string[];
  filter?: RetrievalFilter;
}

export interface RagEvalCaseOutcome {
  caseId: string;
  query: string;
  precisionAtK: number;
  recallAtK: number;
  reciprocalRank: number;
  hitAtK: boolean;
  keywordHit: boolean;
  forbiddenViolation: boolean;
  relevance: AnswerRelevanceTier;
  expectedDocumentIds: string[];
  retrievedDocumentIds: string[];
  topCitation?: string;
}

export interface RagEvalBaselineComparison {
  baselineLabel: string;
  baselineTopK: number;
  baselineMeanPrecisionAtK: number;
  baselineMeanRecallAtK: number;
  baselineMeanReciprocalRank: number;
  deltaPrecisionAtK: number;
  deltaRecallAtK: number;
  deltaMrr: number;
  verdict: 'improved' | 'regressed' | 'unchanged';
}

export interface RagEvaluationResult {
  topK: number;
  totalQueries: number;
  hitRateAtK: number;
  meanPrecisionAtK: number;
  meanRecallAtK: number;
  meanReciprocalRank: number;
  keywordHitRate: number;
  forbiddenViolations: number;
  relevanceBreakdown: {
    high: number;
    medium: number;
    low: number;
  };
  isMockRetrieval: boolean;
  usedCustomQueries: boolean;
  cases: RagEvalCaseOutcome[];
  baselineComparison?: RagEvalBaselineComparison;
}

export interface RagPipelineRunOptions {
  action: RagPipelineAction;
  corpus: RagCorpusTarget;
  strategy?: RagChunkStrategy;
  chunkSize?: number;
  overlapTokens?: number;
  topK?: number;
  compareWithBaseline?: boolean;
  baselineTopK?: number;
  customQueries?: RagEvalCustomQueryInput[];
  embeddingModel?: string;
  embeddingDimensions?: number;
}

export interface RagPipelineResult {
  action: RagPipelineAction;
  corpus: RagCorpusTarget;
  corpusStats: RagCorpusStats;
  strategyUsed: RagChunkStrategy;
  chunkSizeUsed: number;
  overlapTokensUsed: number;
  designRecommendation: RagDesignRecommendation;
  chunkAnalysis?: RagChunkAnalysisResult;
  evaluation?: RagEvaluationResult;
  nextSteps: string[];
  formattedReport: string;
  generatedAt: string;
}
