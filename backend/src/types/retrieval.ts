import type { ChunkMetadata } from './knowledgeBase.js';
import type { ConfidentialityLevel, SourceReference } from './repositories.js';

export type RetrievalStrategy =
  | 'keyword'
  | 'mock_semantic'
  | 'semantic'
  | 'structured'
  | 'hybrid_mock'
  | 'supabase_hybrid';

export interface RetrievalFilter {
  documentId?: string;
  department?: string;
  category?: string;
  /**
   * Highest-sensitivity access levels permitted for the caller.
   * Defaults strictly to ['public', 'internal'] so confidential and
   * restricted personal records are never returned to standard queries.
   */
  allowedAccessLevels?: ConfidentialityLevel[];
  /** Exclude chunks flagged as containing PENDING CONFIRMATION values. */
  excludePendingConfirmation?: boolean;
  /** Explicitly include mock demo data (defaults to true in Stage 03). */
  includeMockData?: boolean;
}

export interface RetrievalQuery {
  query: string;
  topK?: number;
  filter?: RetrievalFilter;
}

export interface IndexedChunk {
  chunkId: string;
  documentId: string;
  documentVersion: string;
  chunkIndex: number;
  content: string;
  sectionTitle: string;
  department: string;
  category: string;
  accessLevel: ConfidentialityLevel;
  contentHash: string;
  isMockDemoData: boolean;
  metadata: ChunkMetadata;
}

export interface ScoredChunkCandidate {
  chunk: IndexedChunk;
  score: number;
  rank: number;
  strategy: Exclude<RetrievalStrategy, 'hybrid_mock' | 'supabase_hybrid'>;
  matchedTerms: string[];
}

export interface RetrievalResultItem {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  documentVersion: string;
  sectionTitle: string;
  content: string;
  department: string;
  category: string;
  accessLevel: ConfidentialityLevel;
  score: number;
  normalizedScore: number;
  rank: number;
  strategyScores: {
    keyword?: number;
    mockSemantic?: number;
    semantic?: number;
    structured?: number;
  };
  matchedTerms: string[];
  sourceReference: SourceReference;
  citationLabel: string;
  hasPendingConfirmation: boolean;
  pendingItems: string[];
  isMockDemoData: boolean;
}

export interface RetrievalResponse {
  query: string;
  normalizedQuery: string;
  retrievalMode: 'hybrid_mock' | 'supabase_hybrid';
  /** True for local mock retrieval; false when backed by Supabase pgvector + PostgreSQL FTS. */
  isMockRetrieval: boolean;
  totalCandidatesEvaluated: number;
  excludedByAccessOrStatus: number;
  results: RetrievalResultItem[];
  appliedFilter: RetrievalFilter;
}

export interface RetrievalEvalCase {
  caseId: string;
  query: string;
  language: 'en' | 'kn' | 'hi';
  category: string;
  expectedDocumentIds: string[];
  /** Optional substring expected inside at least one top-K retrieved chunk. */
  expectedKeywords?: string[];
  /** Optional department/category metadata filter to simulate scoped queries. */
  filter?: RetrievalFilter;
  /** Document IDs that MUST NOT appear in the returned top-K results. */
  forbiddenDocumentIds?: string[];
  /** Source label distinguishing curated English tests from Multilingual-Test-Queries.txt. */
  origin: 'curated_english' | 'multilingual_test_file';
}

export interface RetrievalEvalCaseResult {
  caseId: string;
  query: string;
  language: 'en' | 'kn' | 'hi';
  origin: 'curated_english' | 'multilingual_test_file';
  hitAtK: boolean;
  precisionAtK: number;
  recallAtK: number;
  reciprocalRank: number;
  keywordHit: boolean;
  keywordChecked?: boolean;
  forbiddenViolation: boolean;
  retrievedDocumentIds: string[];
  expectedDocumentIds: string[];
  topCitation?: string;
}

export interface RetrievalEvalSummary {
  topK: number;
  totalCases: number;
  hitRateAtK: number;
  meanPrecisionAtK: number;
  meanRecallAtK: number;
  meanReciprocalRank: number;
  keywordHitRate: number;
  forbiddenViolations: number;
  isMockRetrieval: true;
}

export interface RetrievalEvalReport {
  evaluatedAt: string;
  topK: number;
  isMockRetrieval: true;
  overall: RetrievalEvalSummary;
  english: RetrievalEvalSummary;
  multilingualCrossLingual: RetrievalEvalSummary;
  cases: RetrievalEvalCaseResult[];
}
